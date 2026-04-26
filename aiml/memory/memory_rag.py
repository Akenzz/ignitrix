"""Persistent incident memory with optional LangChain + ChromaDB support."""

from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass
from functools import lru_cache
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from aiml.shared import aiml_root, load_json, reports_path, utc_now_iso, write_json

try:
    from langchain_core.documents import Document
except Exception:  # pragma: no cover - optional dependency
    Document = None

try:
    from langgraph.graph import END, StateGraph
except Exception:  # pragma: no cover - optional dependency
    END = None
    StateGraph = None

try:
    import chromadb
except Exception:  # pragma: no cover - optional dependency
    chromadb = None

try:
    from sentence_transformers import SentenceTransformer
except Exception:  # pragma: no cover - optional dependency
    SentenceTransformer = None


MEMORY_DB_PATH = aiml_root() / "memory_db"
MEMORY_DB_PATH.mkdir(parents=True, exist_ok=True)
FALLBACK_MEMORY_FILE = MEMORY_DB_PATH / "incident_memory.json"
COLLECTION_NAME = "incident_memory"
EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"


@dataclass
class IncidentMemoryRecord:
    """Normalized incident memory payload stored in the vector store."""

    incident_id: str
    machine_id: str
    pattern: str
    hours_before_failure: float
    action_taken: str
    outcome: str
    lesson: str
    symptoms: str
    created_at: str


def _normalize_text(value: Any) -> str:
    """Convert arbitrary values to a compact text string."""

    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    return json.dumps(value, default=str, ensure_ascii=False, sort_keys=True)


def _tokenize(text: str) -> set[str]:
    """Tokenize text for the fallback similarity path."""

    return set(re.findall(r"[a-z0-9_]+", text.lower()))


def _jaccard_similarity(left: str, right: str) -> float:
    """Compute a simple token overlap score when embeddings are unavailable."""

    left_tokens = _tokenize(left)
    right_tokens = _tokenize(right)
    if not left_tokens or not right_tokens:
        return 0.0
    return len(left_tokens & right_tokens) / len(left_tokens | right_tokens)


def _build_pattern_text(record: IncidentMemoryRecord) -> str:
    """Create the searchable text body for a memory record."""

    return (
        f"Incident {record.incident_id} on machine {record.machine_id}. "
        f"Pattern: {record.pattern}. Symptoms: {record.symptoms}. "
        f"Action taken: {record.action_taken}. Outcome: {record.outcome}. "
        f"Lesson: {record.lesson}. Hours before failure: {record.hours_before_failure:.2f}."
    )


def _machine_snapshot_text(machine: dict[str, Any], incident: dict[str, Any], summary: dict[str, Any]) -> str:
    """Capture the sensor state in a compact, human-readable form."""

    readings = machine.get("readings") or {
        key: machine.get(key)
        for key in (
            "spindle_vibration_rms",
            "motor_torque_current",
            "spindle_temp",
            "cutting_force_variance",
            "coolant_flow_rate",
            "axis_position_error",
            "spindle_speed_deviation",
            "power_consumption_delta",
        )
        if machine.get(key) is not None
    }
    return json.dumps(
        {
            "machine_id": machine.get("id") or incident.get("machine_id"),
            "current_anomaly_score": machine.get("current_anomaly_score"),
            "status": machine.get("status"),
            "readings": readings,
            "financial_impact_inr": summary.get("financial_impact_inr"),
        },
        default=str,
        sort_keys=True,
    )


def _record_to_document(record: IncidentMemoryRecord) -> dict[str, Any]:
    """Convert a record to a portable JSON payload."""

    return {
        "incident_id": record.incident_id,
        "machine_id": record.machine_id,
        "pattern": record.pattern,
        "hours_before_failure": record.hours_before_failure,
        "action_taken": record.action_taken,
        "outcome": record.outcome,
        "lesson": record.lesson,
        "symptoms": record.symptoms,
        "created_at": record.created_at,
        "content": _build_pattern_text(record),
    }


def _normalize_lesson(machine_id: str, lesson: dict[str, Any]) -> IncidentMemoryRecord:
    """Normalize a lesson dictionary into a record suitable for storage."""

    incident_id = _normalize_text(lesson.get("incident_id") or lesson.get("id") or f"memory-{machine_id}-{utc_now_iso()}")
    pattern = _normalize_text(lesson.get("pattern") or lesson.get("pattern_combination") or lesson.get("symptoms") or lesson.get("lesson") or "unknown pattern")
    action_taken = _normalize_text(lesson.get("action_taken") or lesson.get("actions_taken") or lesson.get("action") or "unknown")
    outcome = _normalize_text(lesson.get("outcome") or lesson.get("verdict") or lesson.get("status") or "unknown")
    lesson_text = _normalize_text(lesson.get("lesson") or lesson.get("summary") or lesson.get("reasoning") or "No lesson provided.")
    symptoms = _normalize_text(lesson.get("symptoms") or lesson.get("sensor_history") or lesson.get("sensor_pattern") or pattern)
    hours_before_failure = float(lesson.get("hours_before_failure", lesson.get("lead_time_hours", lesson.get("hours_before_resolution", 0.0))) or 0.0)
    created_at = _normalize_text(lesson.get("created_at") or utc_now_iso())
    return IncidentMemoryRecord(
        incident_id=incident_id,
        machine_id=machine_id,
        pattern=pattern,
        hours_before_failure=hours_before_failure,
        action_taken=action_taken,
        outcome=outcome,
        lesson=lesson_text,
        symptoms=symptoms,
        created_at=created_at,
    )


def _load_fallback_records() -> list[dict[str, Any]]:
    """Load fallback-memory records from disk."""

    payload = load_json(FALLBACK_MEMORY_FILE, default=[])
    return payload if isinstance(payload, list) else []


def _write_fallback_records(records: list[dict[str, Any]]) -> None:
    """Persist fallback-memory records to disk."""

    write_json(FALLBACK_MEMORY_FILE, records)


class _SentenceTransformerEmbeddingFunction:
    """Chroma-compatible embedding function backed by sentence-transformers."""

    def __init__(self, model_name: str = EMBEDDING_MODEL_NAME) -> None:
        if SentenceTransformer is None:
            raise RuntimeError("sentence-transformers is not installed")
        self._model = SentenceTransformer(model_name)

    def __call__(self, input: list[str]) -> list[list[float]]:
        embeddings = self._model.encode(input, normalize_embeddings=True)
        return embeddings.tolist()


@lru_cache(maxsize=1)
def _chromadb_collection():
    """Create or open the persistent Chroma collection if dependencies are present."""

    if chromadb is None or SentenceTransformer is None:
        return None
    client = chromadb.PersistentClient(path=str(MEMORY_DB_PATH))
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=_SentenceTransformerEmbeddingFunction(),
        metadata={"hnsw:space": "cosine"},
    )
    _bootstrap_collection(collection)
    return collection


def _record_from_report(payload: dict[str, Any]) -> IncidentMemoryRecord | None:
    """Build a memory record from an incident report payload."""

    incident = payload.get("incident") or {}
    machine = payload.get("machine") or {}
    logs = payload.get("agent_logs") or []
    summary = payload.get("summary") or {}
    incident_id = _normalize_text(incident.get("id"))
    machine_id = _normalize_text(incident.get("machine_id") or machine.get("id") or "unknown")
    if not incident_id:
        return None
    if logs:
        first_log = logs[0]
        action_taken = first_log.get("actions_taken") or first_log.get("reasoning_trace") or "unknown"
        lesson = first_log.get("reasoning_trace") or summary.get("lesson") or payload.get("generated_at") or "resolved incident"
    else:
        action_taken = payload.get("related_escalations") or "unknown"
        lesson = summary.get("severity") or "resolved incident"

    created_at = _normalize_text(incident.get("created_at") or payload.get("generated_at") or utc_now_iso())
    resolved_at = _normalize_text(incident.get("resolved_at") or payload.get("generated_at") or created_at)
    hours_before_failure = 0.0
    try:
        start = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
        end = datetime.fromisoformat(resolved_at.replace("Z", "+00:00"))
        hours_before_failure = max(0.0, (end - start).total_seconds() / 3600.0)
    except Exception:
        hours_before_failure = float(summary.get("hours_before_failure", 0.0) or 0.0)
    return IncidentMemoryRecord(
        incident_id=incident_id,
        machine_id=machine_id,
        pattern=_machine_snapshot_text(machine, incident, summary),
        hours_before_failure=hours_before_failure,
        action_taken=_normalize_text(action_taken),
        outcome=_normalize_text(incident.get("status") or summary.get("status") or "unknown"),
        lesson=_normalize_text(lesson),
        symptoms=_normalize_text(
            {
                "machine": machine.get("id") or machine_id,
                "current_anomaly_score": machine.get("current_anomaly_score"),
                "financial_impact_inr": summary.get("financial_impact_inr"),
            }
        ),
        created_at=created_at,
    )


def _bootstrap_collection(collection: Any) -> None:
    """Seed the vector store with the incident reports already present in reports/."""

    try:
        existing = collection.get(include=["metadatas"])
    except Exception:
        existing = {"ids": []}
    existing_ids = set(existing.get("ids", []))
    for report_file in sorted(reports_path().glob("INC-*.json")):
        payload = load_json(report_file, default=None)
        if not isinstance(payload, dict):
            continue
        incident = payload.get("incident") or {}
        incident_id = _normalize_text(incident.get("id") or report_file.stem)
        if incident_id in existing_ids:
            continue
        if incident.get("status") not in {"resolved", "rejected", "failed"}:
            continue
        record = _record_from_report(payload)
        if record is None:
            continue
        collection.upsert(
            ids=[record.incident_id],
            documents=[_build_pattern_text(record)],
            metadatas=[_record_to_document(record)],
        )


def _load_records() -> list[dict[str, Any]]:
    """Load all memory records from the best available backend."""

    collection = _chromadb_collection()
    if collection is not None:
        try:
            result = collection.get(include=["documents", "metadatas"])
        except Exception:
            return []
        records: list[dict[str, Any]] = []
        for metadata, document, record_id in zip(result.get("metadatas", []), result.get("documents", []), result.get("ids", [])):
            if not metadata:
                continue
            item = dict(metadata)
            item.setdefault("incident_id", record_id)
            item.setdefault("content", document)
            records.append(item)
        return records
    return _load_fallback_records()


def _save_record(record: IncidentMemoryRecord) -> dict[str, Any]:
    """Write a normalized record to the best available backend."""

    payload = _record_to_document(record)
    collection = _chromadb_collection()
    if collection is not None:
        collection.upsert(
            ids=[record.incident_id],
            documents=[payload["content"]],
            metadatas=[payload],
        )
    else:
        records = _load_fallback_records()
        records = [existing for existing in records if existing.get("incident_id") != record.incident_id]
        records.append(payload)
        _write_fallback_records(records)
    return payload


def _search_records(machine_id: str, symptoms: str, top_k: int = 3) -> list[dict[str, Any]]:
    """Search for similar incident memories."""

    query = f"machine_id={machine_id}; symptoms={symptoms}".strip()
    collection = _chromadb_collection()
    if collection is not None:
        where = {"machine_id": machine_id} if machine_id else None
        try:
            result = collection.query(query_texts=[query], n_results=top_k, where=where)
        except Exception:
            result = {"metadatas": [[]], "documents": [[]], "distances": [[]]}
        matches: list[dict[str, Any]] = []
        metadatas = result.get("metadatas", [[]])[0]
        documents = result.get("documents", [[]])[0]
        distances = result.get("distances", [[]])[0]
        for metadata, document, distance in zip(metadatas, documents, distances):
            if not metadata:
                continue
            similarity = max(0.0, 1.0 - float(distance or 0.0))
            match = dict(metadata)
            match.setdefault("content", document)
            match["similarity"] = round(similarity, 4)
            matches.append(match)
        return matches

    records = _load_records()
    scored: list[tuple[float, dict[str, Any]]] = []
    for record in records:
        body = f"{record.get('content', '')} {record.get('symptoms', '')} {record.get('pattern', '')}"
        score = _jaccard_similarity(query, body)
        if machine_id and record.get("machine_id") == machine_id:
            score += 0.15
        scored.append((min(1.0, score), record))
    scored.sort(key=lambda item: item[0], reverse=True)
    matches = []
    for score, record in scored[:top_k]:
        match = dict(record)
        match["similarity"] = round(score, 4)
        matches.append(match)
    return matches


def _format_search_response(machine_id: str, symptoms: str, matches: list[dict[str, Any]]) -> str:
    """Return a structured JSON string for downstream agents."""

    payload = {
        "machine_id": machine_id,
        "symptoms": symptoms,
        "memory_match": bool(matches),
        "matches": [
            {
                "incident_id": match.get("incident_id"),
                "machine_id": match.get("machine_id"),
                "similarity": match.get("similarity", 0.0),
                "pattern": match.get("pattern"),
                "hours_before_failure": match.get("hours_before_failure", 0.0),
                "action_taken": match.get("action_taken"),
                "outcome": match.get("outcome"),
                "lesson": match.get("lesson"),
            }
            for match in matches
        ],
    }
    return json.dumps(payload, indent=2, default=str)


def _seed_existing_reports() -> None:
    """Seed memory from the incident reports already checked into the repo."""

    collection = _chromadb_collection()
    if collection is None:
        existing_records = {record.get("incident_id"): record for record in _load_fallback_records() if record.get("incident_id")}
        for report_file in sorted(reports_path().glob("INC-*.json")):
            payload = load_json(report_file, default=None)
            if not isinstance(payload, dict):
                continue
            record = _record_from_report(payload)
            if record is None:
                continue
            existing_records[record.incident_id] = _record_to_document(record)
        if existing_records:
            _write_fallback_records(list(existing_records.values()))
        return
    _bootstrap_collection(collection)


_seed_existing_reports()


def search_incident_memory(machine_id: str, symptoms: str) -> str:
    """Retrieve similar past incidents for the provided machine and symptom pattern."""

    matches = _search_records(machine_id, symptoms)
    if not matches:
        return json.dumps(
            {
                "machine_id": machine_id,
                "symptoms": symptoms,
                "memory_match": False,
                "matches": [],
                "summary": "No similar past incidents found.",
            },
            indent=2,
        )
    return _format_search_response(machine_id, symptoms, matches)


def write_incident_memory(machine_id: str, lesson: dict[str, Any]) -> dict[str, Any]:
    """Store a learned incident lesson in the persistent memory store."""

    record = _normalize_lesson(machine_id, lesson)
    payload = _save_record(record)
    return {
        "saved": True,
        "incident_id": payload["incident_id"],
        "machine_id": payload["machine_id"],
        "pattern": payload["pattern"],
    }


def summarize_memory_match(machine_id: str, symptoms: str) -> dict[str, Any]:
    """Convenience helper for agent-side parsing of the search payload."""

    payload = json.loads(search_incident_memory(machine_id, symptoms))
    matches = payload.get("matches") or []
    top_match = matches[0] if matches else {}
    return {
        "memory_match": bool(matches),
        "top_similarity": float(top_match.get("similarity", 0.0) or 0.0),
        "top_match": top_match,
        "payload": payload,
    }