"""Production quality agent for batch failure response."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.agent_runtime import run_groq_tool_loop, tool_schema
from aiml.mcp.mcp_server import file_incident_report, get_machine_status, halt_production_job, notify_supervisor, reassign_job
from aiml.shared import MACHINE_IDS, as_float, fetch_all


SYSTEM_PROMPT = (
    "You are the Production Quality Agent for Bharat Auto Components. Your job is to prevent batch failures "
    "and scrap. You watch production jobs in real time and intervene when failure probability is high. If "
    "scrap_probability > 0.75, halt the job. If 0.55-0.75, try reassigning to a healthier machine first. Always check "
    "if the OEM delivery deadline is still achievable after any intervention. Every scrapped piston costs ₹4,500. "
    "Think about ROI of intervention."
)


def _best_target_machine(current_machine_id: str) -> str | None:
    """Find the healthiest machine that is not the current one."""

    candidates = []
    for machine_id in MACHINE_IDS:
        if machine_id == current_machine_id:
            continue
        status = get_machine_status(machine_id)
        if "error" not in status:
            candidates.append((machine_id, float(status.get("health_score", 0.0))))
    if not candidates:
        return None
    candidates.sort(key=lambda item: item[1], reverse=True)
    return candidates[0][0]


def _fallback_actions(job_id: str, scrap_probability: float, machine_id: str) -> dict[str, Any]:
    """Execute a deterministic production response when Groq is unavailable."""

    actions: list[dict[str, Any]] = []
    reasoning = [f"Scrap probability for {job_id} is {scrap_probability:.2f}."]
    machine_status = get_machine_status(machine_id)
    actions.append({"tool": "get_machine_status", "result": machine_status})

    if scrap_probability > 0.75:
        halt = halt_production_job(job_id, reason="Critical scrap risk", safe_stop=True)
        actions.append({"tool": "halt_production_job", "result": halt})
        incident = file_incident_report(incident_id="INC-1002", include_agent_trace=True)
        actions.append({"tool": "file_incident_report", "result": incident})
        notify = notify_supervisor(
            message=f"Job {job_id} on {machine_id} halted due to scrap risk {scrap_probability:.2f}.",
            severity="high",
            channel="whatsapp",
        )
        actions.append({"tool": "notify_supervisor", "result": notify})
        reasoning.append("Probability exceeded critical threshold, halted the job and escalated.")
    elif scrap_probability >= 0.55:
        target_machine = _best_target_machine(machine_id)
        if target_machine:
            reassigned = reassign_job(job_id, target_machine)
            actions.append({"tool": "reassign_job", "result": reassigned})
            reasoning.append(f"Attempted reassignment to healthier machine {target_machine}.")
            if not reassigned.get("reassigned"):
                halt = halt_production_job(job_id, reason="Reassignment blocked by capacity or tooling", safe_stop=True)
                actions.append({"tool": "halt_production_job", "result": halt})
        else:
            halt = halt_production_job(job_id, reason="No healthy target machine available", safe_stop=True)
            actions.append({"tool": "halt_production_job", "result": halt})
            reasoning.append("No suitable machine existed, so the job was halted." )
    else:
        reasoning.append("Risk level was manageable, so the job continues with monitoring.")

    return {
        "reasoning_trace": " ".join(reasoning),
        "actions_taken": actions,
        "status": "completed",
    }


def run_production_agent(job_id: str, scrap_probability: float, machine_id: str) -> dict[str, Any]:
    """Run the production agent loop and return the decision trace."""

    scrap_probability = as_float(scrap_probability)
    user_prompt = f"job_id={job_id}; scrap_probability={scrap_probability:.4f}; machine_id={machine_id}"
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
            "halt_production_job",
            "Halt a job to prevent scrap.",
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
        tool_schema(
            "reassign_job",
            "Move the job to a healthier machine.",
            {
                "type": "object",
                "properties": {
                    "job_id": {"type": "string"},
                    "target_machine_id": {"type": "string"},
                },
                "required": ["job_id", "target_machine_id"],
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
            "file_incident_report",
            "Generate a structured incident report for the event.",
            {
                "type": "object",
                "properties": {
                    "incident_id": {"type": "string"},
                    "include_agent_trace": {"type": "boolean"},
                },
                "required": ["incident_id"],
                "additionalProperties": False,
            },
        ),
    ]
    result = run_groq_tool_loop(
        SYSTEM_PROMPT,
        user_prompt,
        tools,
        {
            "get_machine_status": get_machine_status,
            "halt_production_job": halt_production_job,
            "reassign_job": reassign_job,
            "notify_supervisor": notify_supervisor,
            "file_incident_report": file_incident_report,
        },
    )
    if result["status"] == "fallback":
        return _fallback_actions(job_id, scrap_probability, machine_id)
    return result
