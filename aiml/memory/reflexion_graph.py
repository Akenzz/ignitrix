"""LangGraph reflexion loop that learns from resolved incidents."""

from __future__ import annotations

import json
from typing import Any, TypedDict

from aiml.agent_runtime import groq_client
from aiml.memory.memory_rag import write_incident_memory

try:
    from langgraph.graph import END, StateGraph
except Exception:  # pragma: no cover - optional dependency
    END = None
    StateGraph = None


class ReflexionState(TypedDict, total=False):
    """State carried through the reflexion workflow."""

    incident_payload: dict[str, Any]
    sensor_history: list[dict[str, Any]]
    action_taken: Any
    outcome: str
    evaluation: dict[str, Any]
    memory_result: dict[str, Any]


SYSTEM_PROMPT = (
    "You are the Reflexion Evaluator Agent for BharatAuto ColdGuard. "
    "Analyze the full incident context and return ONLY valid JSON with keys: "
    "earliest_warning_point, pattern_combination, verdict, lesson, hours_before_failure, action_taken, outcome. "
    "The verdict must be one of: too early, late, correct. "
    "Use the sensor history, the action taken, and the final outcome to produce a concise lesson."
)


def _build_sensor_history(incident_payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Extract a compact sensor history from the incident payload."""

    if incident_payload.get("sensor_history"):
        return list(incident_payload["sensor_history"])
    machine = incident_payload.get("machine") or {}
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
    history = [
        {
            "timestamp": machine.get("last_sensor_timestamp") or incident_payload.get("generated_at"),
            "machine_id": machine.get("id") or incident_payload.get("incident", {}).get("machine_id"),
            "readings": readings,
            "current_anomaly_score": machine.get("current_anomaly_score"),
        }
    ]
    return history


def _build_action_taken(incident_payload: dict[str, Any]) -> Any:
    """Derive the action taken from the incident payload."""

    if incident_payload.get("action_taken") is not None:
        return incident_payload["action_taken"]
    logs = incident_payload.get("agent_logs") or []
    if logs:
        return logs[0].get("actions_taken") or logs[0].get("reasoning_trace")
    return incident_payload.get("summary", {}).get("status")


def _fallback_evaluation(incident_payload: dict[str, Any], sensor_history: list[dict[str, Any]], action_taken: Any, outcome: str) -> dict[str, Any]:
    """Create a deterministic lesson when the LLM is unavailable."""

    machine = incident_payload.get("machine") or {}
    incident = incident_payload.get("incident") or {}
    current_anomaly_score = float(machine.get("current_anomaly_score") or 0.0)
    verdict = "correct"
    if current_anomaly_score >= 0.85:
        verdict = "late"
    elif current_anomaly_score <= 0.35:
        verdict = "too early"
    return {
        "earliest_warning_point": sensor_history[0].get("timestamp") if sensor_history else incident.get("created_at"),
        "pattern_combination": json.dumps({"machine": machine.get("id"), "current_anomaly_score": current_anomaly_score, "history_points": len(sensor_history)}, default=str),
        "verdict": verdict,
        "lesson": "Use machine history, sensor drift, and action timing to intervene earlier on repeated patterns.",
        "hours_before_failure": float(incident_payload.get("summary", {}).get("hours_before_failure", 0.0) or 0.0),
        "action_taken": action_taken,
        "outcome": outcome,
    }


def evaluate_incident(state: ReflexionState) -> ReflexionState:
    """Evaluate the resolved incident and derive the lesson JSON."""

    incident_payload = state["incident_payload"]
    sensor_history = state.get("sensor_history") or _build_sensor_history(incident_payload)
    action_taken = state.get("action_taken") or _build_action_taken(incident_payload)
    outcome = state.get("outcome") or incident_payload.get("incident", {}).get("status") or incident_payload.get("summary", {}).get("status") or "unknown"

    client = groq_client()
    prompt_payload = {
        "incident": incident_payload.get("incident"),
        "sensor_history": sensor_history,
        "action_taken": action_taken,
        "outcome": outcome,
        "related_escalations": incident_payload.get("related_escalations", []),
        "agent_logs": incident_payload.get("agent_logs", []),
    }

    if client is None:
        evaluation = _fallback_evaluation(incident_payload, sensor_history, action_taken, outcome)
    else:
        try:
            response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": json.dumps(prompt_payload, default=str)},
                ],
                temperature=0.1,
            )
            content = (response.choices[0].message.content or "").strip()
            evaluation = json.loads(content) if content else _fallback_evaluation(incident_payload, sensor_history, action_taken, outcome)
        except Exception:
            evaluation = _fallback_evaluation(incident_payload, sensor_history, action_taken, outcome)

    return {
        **state,
        "sensor_history": sensor_history,
        "action_taken": action_taken,
        "outcome": outcome,
        "evaluation": evaluation,
    }


def write_memory(state: ReflexionState) -> ReflexionState:
    """Persist the evaluated lesson in the incident memory store."""

    incident_payload = state["incident_payload"]
    incident = incident_payload.get("incident") or {}
    machine = incident_payload.get("machine") or {}
    evaluation = state.get("evaluation") or {}
    lesson = {
        "incident_id": incident.get("id") or incident_payload.get("incident_id") or "unknown",
        "machine_id": machine.get("id") or incident.get("machine_id") or "unknown",
        "pattern": evaluation.get("pattern_combination") or evaluation.get("earliest_warning_point") or "unknown",
        "hours_before_failure": evaluation.get("hours_before_failure", 0.0),
        "action_taken": evaluation.get("action_taken") or state.get("action_taken"),
        "outcome": evaluation.get("outcome") or state.get("outcome"),
        "lesson": evaluation.get("lesson") or "Reflexion lesson recorded.",
        "symptoms": json.dumps(state.get("sensor_history") or [], default=str),
    }
    memory_result = write_incident_memory(lesson["machine_id"], lesson)
    return {
        **state,
        "memory_result": memory_result,
    }


def _build_graph():
    """Build the LangGraph workflow if LangGraph is installed."""

    if StateGraph is None or END is None:
        return None
    graph = StateGraph(ReflexionState)
    graph.add_node("evaluate_incident", evaluate_incident)
    graph.add_node("write_memory", write_memory)
    graph.set_entry_point("evaluate_incident")
    graph.add_edge("evaluate_incident", "write_memory")
    graph.add_edge("write_memory", END)
    return graph.compile()


_REFLEXION_GRAPH = _build_graph()


def run_reflexion(incident_payload: dict[str, Any], sensor_history: list[dict[str, Any]] | None = None, action_taken: Any | None = None, outcome: str | None = None) -> dict[str, Any]:
    """Run the reflexion workflow and persist the learned lesson."""

    initial_state: ReflexionState = {
        "incident_payload": incident_payload,
        "sensor_history": sensor_history or incident_payload.get("sensor_history") or [],
        "action_taken": action_taken,
        "outcome": outcome,
    }
    if _REFLEXION_GRAPH is not None:
        return dict(_REFLEXION_GRAPH.invoke(initial_state))
    evaluated = evaluate_incident(initial_state)
    return dict(write_memory(evaluated))