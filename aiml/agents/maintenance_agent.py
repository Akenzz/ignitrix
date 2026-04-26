"""Maintenance agent for machine anomaly response."""

from __future__ import annotations

import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.agent_runtime import run_groq_tool_loop, tool_schema
from aiml.mcp.mcp_server import get_inventory_level, get_machine_status, halt_production_job, notify_supervisor, schedule_maintenance
from aiml.memory.memory_rag import search_incident_memory, summarize_memory_match
from aiml.shared import MACHINE_IDS, as_float, fetch_all


SYSTEM_PROMPT = (
    "You are the Maintenance Agent for Bharat Auto Components, a CNC machine parts manufacturer. "
    "Your job is to investigate machine health alerts and take appropriate action. You have access "
    "to tools to check machine status, schedule maintenance, halt jobs, and escalate to supervisors. "
    "Always think step by step. Show your reasoning clearly. If anomaly_score > 0.85, you MUST call "
    "notify_supervisor before scheduling maintenance. Always check inventory for required spare parts "
    "before scheduling. Be decisive — this factory loses ₹2 lakh per hour of unplanned downtime."
)


def _sensor_symptoms(status: dict[str, Any], anomaly_score: float) -> str:
    """Create a compact symptom string for memory search."""

    readings = status.get("readings", {})
    readings_text = ", ".join(f"{key}={readings.get(key)}" for key in readings)
    return f"anomaly_score={anomaly_score:.4f}; status={status.get('status')}; active_job_id={status.get('active_job_id')}; {readings_text}"


def _memory_override_actions(machine_id: str, status: dict[str, Any], anomaly_score: float, memory_result: dict[str, Any]) -> dict[str, Any] | None:
    """Act immediately when memory matches a past failure pattern."""

    top_match = memory_result.get("top_match") or {}
    if not memory_result.get("memory_match"):
        return None
    if float(top_match.get("similarity", 0.0) or 0.0) < 0.65:
        return None

    actions: list[dict[str, Any]] = []
    reasoning = [
        f"Memory matched prior incident {top_match.get('incident_id')} with similarity {float(top_match.get('similarity', 0.0) or 0.0):.2f}.",
        f"Previously caused {top_match.get('outcome')} in {top_match.get('hours_before_failure', 0.0)} hours.",
    ]
    actions.append({"tool": "get_machine_status", "result": status})
    actions.append({"tool": "get_inventory_level", "result": get_inventory_level("SKU-BEARING-7204")})
    escalation = notify_supervisor(
        message=(
            f"This pattern matches previous incident {top_match.get('incident_id')} on {machine_id}. "
            f"Previously caused failure in {top_match.get('hours_before_failure', 0.0)} hours. Immediate action taken."
        ),
        severity="critical",
        channel="whatsapp",
    )
    actions.append({"tool": "notify_supervisor", "result": escalation})

    if anomaly_score >= 0.5 or float(top_match.get("hours_before_failure", 0.0) or 0.0) <= 12.0:
        halt = halt_production_job(status.get("active_job_id") or "", reason="Memory-matched critical pattern", safe_stop=True)
        actions.append({"tool": "halt_production_job", "result": halt})
        reasoning.append("Matched pattern suggests early intervention should stop the job before threshold breach.")
    else:
        scheduled = schedule_maintenance(
            machine_id=machine_id,
            start_time=datetime.now(timezone.utc).isoformat(),
            duration_hrs=2.0,
            reason="Memory-matched preventive maintenance",
        )
        actions.append({"tool": "schedule_maintenance", "result": scheduled})
        reasoning.append("Matched pattern suggests preventive maintenance before escalation.")

    return {
        "reasoning_trace": " ".join(reasoning),
        "actions_taken": actions,
        "status": "completed",
        "memory_match": True,
    }


def _fallback_actions(machine_id: str, anomaly_score: float, active_job_id: str | None) -> dict[str, Any]:
    """Execute a deterministic maintenance response when Groq is unavailable."""

    actions: list[dict[str, Any]] = []
    reasoning = [f"Observed anomaly score {anomaly_score:.2f} for {machine_id}."]
    status = get_machine_status(machine_id)
    inventory = get_inventory_level("SKU-BEARING-7204")
    actions.append({"tool": "get_machine_status", "result": status})
    actions.append({"tool": "get_inventory_level", "result": inventory})

    if anomaly_score > 0.85:
        escalation = notify_supervisor(
            message=f"Machine {machine_id} anomaly score {anomaly_score:.2f}; immediate inspection needed.",
            severity="critical",
            channel="whatsapp",
        )
        actions.append({"tool": "notify_supervisor", "result": escalation})
        reasoning.append("Severity crossed critical threshold, escalated to supervisor before intervention.")

    if anomaly_score > 0.9 or status.get("readings", {}).get("spindle_temp", 0) >= 90:
        halt = halt_production_job(active_job_id or status.get("active_job_id") or "", reason="Critical equipment anomaly", safe_stop=True)
        actions.append({"tool": "halt_production_job", "result": halt})
        reasoning.append("Critical thermal or anomaly condition justified a safe stop.")
    else:
        scheduled = schedule_maintenance(
            machine_id=machine_id,
            start_time=datetime.now(timezone.utc).isoformat(),
            duration_hrs=2.0,
            reason="Predictive maintenance from anomaly score",
        )
        actions.append({"tool": "schedule_maintenance", "result": scheduled})
        reasoning.append("Scheduled maintenance before the condition degrades further.")

    return {
        "reasoning_trace": " ".join(reasoning),
        "actions_taken": actions,
        "status": "completed",
    }


def run_maintenance_agent(machine_id: str, anomaly_score: float, active_job_id: str | None = None) -> dict[str, Any]:
    """Run the maintenance agent loop and return its reasoning trace and actions."""

    anomaly_score = as_float(anomaly_score)
    status = get_machine_status(machine_id)
    symptoms = _sensor_symptoms(status, anomaly_score)
    memory_context = search_incident_memory(machine_id, symptoms)
    memory_summary = summarize_memory_match(machine_id, symptoms)
    memory_override = _memory_override_actions(machine_id, status, anomaly_score, memory_summary)
    if memory_override is not None:
        return memory_override

    user_prompt = f"machine_id={machine_id}; anomaly_score={anomaly_score:.4f}; active_job_id={active_job_id or 'none'}; symptoms={symptoms}"
    system_prompt = f"{SYSTEM_PROMPT}\n\nPAST INCIDENTS:\n{memory_context}\n\nRULE: If the current sensor pattern matches a past failure pattern, act immediately even if the anomaly score is below threshold. Memory overrides threshold logic."
    tools = [
        tool_schema(
            "get_machine_status",
            "Retrieve the current health, sensor readings, and active job for a machine.",
            {
                "type": "object",
                "properties": {"machine_id": {"type": "string"}},
                "required": ["machine_id"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "get_inventory_level",
            "Retrieve current inventory and remaining days of stock for a SKU.",
            {
                "type": "object",
                "properties": {"sku_id": {"type": "string"}},
                "required": ["sku_id"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "notify_supervisor",
            "Escalate a critical event to the supervisor channel.",
            {
                "type": "object",
                "properties": {
                    "message": {"type": "string"},
                    "severity": {"type": "string"},
                    "channel": {"type": "string"},
                },
                "required": ["message", "severity"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "schedule_maintenance",
            "Schedule preventive maintenance for a machine.",
            {
                "type": "object",
                "properties": {
                    "machine_id": {"type": "string"},
                    "start_time": {"type": "string"},
                    "duration_hrs": {"type": "number"},
                    "reason": {"type": "string"},
                },
                "required": ["machine_id", "start_time", "duration_hrs", "reason"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "halt_production_job",
            "Halt the active production job on a machine.",
            {
                "type": "object",
                "properties": {
                    "job_id": {"type": "string"},
                    "reason": {"type": "string"},
                    "safe_stop": {"type": "boolean"},
                },
                "required": ["job_id", "reason"],
                "additionalProperties": False,
            },
        ),
    ]
    result = run_groq_tool_loop(
        system_prompt,
        user_prompt,
        tools,
        {
            "get_machine_status": get_machine_status,
            "get_inventory_level": get_inventory_level,
            "notify_supervisor": notify_supervisor,
            "schedule_maintenance": schedule_maintenance,
            "halt_production_job": halt_production_job,
        },
    )
    if result["status"] == "fallback":
        fallback = _fallback_actions(machine_id, anomaly_score, active_job_id)
        fallback["memory_match"] = memory_summary.get("memory_match", False)
        return fallback
    result["memory_match"] = memory_summary.get("memory_match", False)
    return result
