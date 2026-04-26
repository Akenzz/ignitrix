"""Orchestrator agent that routes factory alerts to specialist agents."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.agent_runtime import groq_client
from aiml.agents.maintenance_agent import run_maintenance_agent
from aiml.agents.production_agent import run_production_agent
from aiml.agents.supplychain_agent import run_supplychain_agent
from aiml.memory.memory_rag import search_incident_memory, summarize_memory_match


SYSTEM_PROMPT = (
    "You are the Orchestrator Agent for Bharat Auto Components. Every 60 seconds you receive scores from three ML models across the factory. "
    "Your job is to identify which alerts are genuinely urgent vs noise, detect cascade events, decide which specialist agents to trigger and in what order, "
    "resolve conflicts, and return a structured action plan. Output ONLY valid JSON in this format: {\n"
    "  'cascade_detected': bool,\n"
    "  'cascade_description': str or null,\n"
    "  'memory_match': bool,\n"
    "  'actions': [\n"
    "    {'agent': 'maintenance'|'production'|'supplychain', 'params': {...}, 'priority': 'critical'|'high'|'medium'}\n"
    "  ],\n"
    "  'reasoning': str\n"
    "}"
)


def _memory_context_for_scores(all_scores: dict[str, Any]) -> tuple[str, bool, dict[str, Any]]:
    """Build memory context for the orchestrator prompt and priority decisions."""

    memories: list[dict[str, Any]] = []
    memory_match = False

    for item in all_scores.get("equipment", []):
        machine_id = item.get("machine_id")
        if not machine_id:
            continue
        symptoms = f"anomaly_score={item.get('anomaly_score', 0.0)}; active_job={item.get('active_job')}; current_anomaly_score={item.get('current_anomaly_score', item.get('anomaly_score', 0.0))}"
        payload = summarize_memory_match(machine_id, symptoms)
        if payload.get("memory_match"):
            memory_match = True
            memories.append({"kind": "equipment", "machine_id": machine_id, **payload})

    for item in all_scores.get("production", []):
        machine_id = item.get("machine_id")
        if not machine_id:
            continue
        symptoms = f"scrap_probability={item.get('scrap_probability', 0.0)}; job_id={item.get('job_id')}"
        payload = summarize_memory_match(machine_id, symptoms)
        if payload.get("memory_match"):
            memory_match = True
            memories.append({"kind": "production", "machine_id": machine_id, **payload})

    for item in all_scores.get("supplychain", []):
        sku_id = item.get("sku_id")
        if not sku_id:
            continue
        payload_text = search_incident_memory(sku_id, f"stockout_probability={item.get('stockout_probability', 0.0)}; days_until_stockout={item.get('days_until_stockout', 0.0)}")
        payload = json.loads(payload_text)
        if payload.get("memory_match"):
            memory_match = True
            memories.append({"kind": "supplychain", "sku_id": sku_id, **payload})

    if not memories:
        return "No relevant memory matches.", False, {"memory_match": False, "memories": []}

    memory_blob = json.dumps({"memory_match": memory_match, "memories": memories}, indent=2, default=str)
    return memory_blob, memory_match, {"memory_match": memory_match, "memories": memories}


def _fallback_plan(all_scores: dict[str, Any]) -> dict[str, Any]:
    """Create a deterministic action plan when Groq is unavailable."""

    actions: list[dict[str, Any]] = []
    cascade_detected = False
    cascade_description = None
    memory_context, memory_match, _ = _memory_context_for_scores(all_scores)
    equipment = all_scores.get("equipment", [])
    production = all_scores.get("production", [])
    supplychain = all_scores.get("supplychain", [])

    high_equipment = next((item for item in equipment if item.get("anomaly_score", 0) >= 0.85), None)
    high_production = next((item for item in production if item.get("scrap_probability", 0) >= 0.75), None)
    high_supply = next((item for item in supplychain if item.get("stockout_probability", 0) >= 0.75), None)

    equipment_job = high_equipment.get("active_job") if high_equipment else None
    if high_equipment and high_production and equipment_job in {high_production.get("job_id"), high_production.get("active_job_id")}:
        cascade_detected = True
        cascade_description = f"Cascade between machine {high_equipment['machine_id']} and job {high_production['job_id']}."
        actions.append({"agent": "maintenance", "params": {"machine_id": high_equipment["machine_id"], "anomaly_score": high_equipment["anomaly_score"], "active_job_id": equipment_job}, "priority": "critical"})
        actions.append({"agent": "production", "params": {"job_id": high_production["job_id"], "scrap_probability": high_production["scrap_probability"], "machine_id": high_production["machine_id"]}, "priority": "critical"})
    elif high_equipment:
        actions.append({"agent": "maintenance", "params": {"machine_id": high_equipment["machine_id"], "anomaly_score": high_equipment["anomaly_score"], "active_job_id": equipment_job}, "priority": "high"})
    if high_production:
        actions.append({"agent": "production", "params": {"job_id": high_production["job_id"], "scrap_probability": high_production["scrap_probability"], "machine_id": high_production["machine_id"]}, "priority": "high"})
    if high_supply:
        actions.append({"agent": "supplychain", "params": {"sku_id": high_supply["sku_id"], "stockout_probability": high_supply["stockout_probability"], "days_until_stockout": high_supply["days_until_stockout"]}, "priority": "high"})

    if memory_match:
        for action in actions:
            if action.get("priority") != "critical":
                action["priority"] = "critical"

    return {
        "cascade_detected": cascade_detected,
        "cascade_description": cascade_description,
        "memory_match": memory_match,
        "actions": actions,
        "reasoning": f"Deterministic fallback plan based on current thresholds. Memory context: {memory_context}",
    }


def run_orchestrator(all_scores: dict[str, Any]) -> dict[str, Any]:
    """Create an action plan and trigger specialist agents sequentially."""

    client = groq_client()
    memory_context, memory_match, memory_details = _memory_context_for_scores(all_scores)
    if client is None:
        plan = _fallback_plan(all_scores)
    else:
        try:
            response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": f"{SYSTEM_PROMPT}\n\nPAST INCIDENTS AND MEMORY MATCHES:\n{memory_context}"},
                    {"role": "user", "content": json.dumps({"all_scores": all_scores, "memory": memory_details}, default=str)},
                ],
                temperature=0.2,
            )
            content = response.choices[0].message.content or ""
            try:
                plan = json.loads(content)
            except json.JSONDecodeError:
                plan = _fallback_plan(all_scores)
        except Exception:
            plan = _fallback_plan(all_scores)

    if memory_match:
        plan["memory_match"] = True
        plan["reasoning"] = f"{plan.get('reasoning', '')} Memory matches detected, so priorities were increased."
    else:
        plan.setdefault("memory_match", False)

    results: list[dict[str, Any]] = []
    for action in plan.get("actions", []):
        agent = action.get("agent")
        params = action.get("params", {})
        if agent == "maintenance":
            results.append({"agent": agent, "result": run_maintenance_agent(**params)})
        elif agent == "production":
            results.append({"agent": agent, "result": run_production_agent(**params)})
        elif agent == "supplychain":
            results.append({"agent": agent, "result": run_supplychain_agent(**params)})

    return {
        **plan,
        "results": results,
        "status": "completed",
    }


def main() -> None:
    """Smoke-test the orchestrator against a small demo payload."""

    demo = {
        "equipment": [{"machine_id": "M7", "anomaly_score": 0.89, "active_job": "JOB-441"}],
        "production": [{"job_id": "JOB-441", "scrap_probability": 0.72, "machine_id": "M7"}],
        "supplychain": [{"sku_id": "SKU-BEARING-7204", "stockout_probability": 0.86, "days_until_stockout": 3}],
    }
    print(json.dumps(run_orchestrator(demo), indent=2, default=str))


if __name__ == "__main__":
    main()
