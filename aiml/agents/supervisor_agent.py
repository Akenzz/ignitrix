"""Supervisor escalation agent for human approval workflows."""

from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.agent_runtime import groq_client, post_json
from aiml.memory.memory_rag import summarize_memory_match
from aiml.shared import env_value


SYSTEM_PROMPT = (
    "You are the Supervisor Escalation Agent. A critical event has been detected at Bharat Auto Components. "
    "Your job is to compose a clear, urgent, actionable WhatsApp message for the plant supervisor. The message must be under 300 characters, "
    "include what failed, which machine/SKU, financial impact, and recommended action. End with: Reply YES to approve / NO to reject. "
    "Also decide: should this be WhatsApp only, or also a voice call? Voice call if estimated loss > ₹5 lakh or if it's between 10PM-6AM."
)


def _determine_channel(financial_impact_inr: float) -> str:
    """Choose the escalation channel based on severity and time of day."""

    hour = datetime.now(timezone.utc).hour
    if financial_impact_inr > 500000 or hour >= 22 or hour < 6:
        return "both"
    return "whatsapp"


def _compose_fallback_message(incident_context: dict[str, Any]) -> str:
    """Build a short emergency message when Groq is unavailable."""

    subject = incident_context.get("machine_id") or incident_context.get("sku_id") or "asset"
    failure = incident_context.get("type", "critical event")
    impact = int(float(incident_context.get("financial_impact_inr", 0)))
    return f"{failure} on {subject}. Impact ₹{impact}. Action required now. Reply YES to approve / NO to reject."


def _memory_context(incident_context: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    """Fetch a short memory summary for the supervisor escalation message."""

    machine_id = incident_context.get("machine_id") or incident_context.get("id") or ""
    symptoms = incident_context.get("symptoms") or incident_context.get("reasoning_trace") or incident_context.get("type", "critical event")
    if not machine_id:
        return "", {"memory_match": False}
    payload = summarize_memory_match(machine_id, str(symptoms))
    if payload.get("memory_match"):
        top_match = payload.get("top_match") or {}
        memory_line = (
            f"This pattern matches previous incident {top_match.get('incident_id')}. "
            f"Previously caused failure in {top_match.get('hours_before_failure', 0.0)} hours."
        )
        return memory_line, payload
    return "", payload


def _poll_response(escalation_id: Any, timeout_seconds: int = 30) -> dict[str, Any] | None:
    """Poll the Java webhook response endpoint for a supervisor reply."""

    backend_url = env_value("JAVA_BACKEND_URL", "http://localhost:8080")
    end_time = datetime.now(timezone.utc).timestamp() + timeout_seconds
    while datetime.now(timezone.utc).timestamp() < end_time:
        try:
            response = requests.get(
                f"{backend_url.rstrip('/')}/api/supervisor/respond",
                params={"escalation_id": escalation_id},
                timeout=15.0,
            )
            if response.ok:
                try:
                    payload = response.json()
                except ValueError:
                    payload = {"text": response.text}
                if payload:
                    return payload
        except requests.RequestException:
            pass
    return None


def run_supervisor_agent(incident_context: dict[str, Any]) -> dict[str, Any]:
    """Compose the supervisor message, send it to Java, and poll for a response."""

    client = groq_client()
    financial_impact = float(incident_context.get("financial_impact_inr", 0.0))
    channel = _determine_channel(financial_impact)
    memory_line, memory_summary = _memory_context(incident_context)
    if client is None:
        message = _compose_fallback_message(incident_context)
    else:
        try:
            response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": f"{SYSTEM_PROMPT}\n\nPAST INCIDENTS:\n{memory_line or 'No similar incidents found.'}"},
                    {"role": "user", "content": str(incident_context)},
                ],
                temperature=0.2,
            )
            message = (response.choices[0].message.content or _compose_fallback_message(incident_context)).strip()
        except Exception:
            message = _compose_fallback_message(incident_context)

    if memory_line:
        message = f"{memory_line} {message}".strip()

    backend_url = env_value("JAVA_BACKEND_URL", "http://localhost:8080")
    payload = {
        "message": message[:300],
        "channel": channel,
        "supervisor_phone": "+919876543210",
        "incident_id": incident_context.get("incident_id") or incident_context.get("id") or "unknown",
        "financial_impact_inr": financial_impact,
    }
    try:
        response_payload = post_json(f"{backend_url.rstrip('/')}/api/escalate", payload, timeout=20.0)
    except Exception as exc:  # pragma: no cover - external webhook failure path
        response_payload = {"error": str(exc)}
    escalation_id = response_payload.get("escalation_id") or response_payload.get("id")
    poll_result = _poll_response(escalation_id, timeout_seconds=30) if escalation_id else None
    return {
        "message_sent": True,
        "channel": channel,
        "escalation_id": escalation_id,
        "message": message[:300],
        "memory_match": memory_summary.get("memory_match", False),
        "supervisor_response": poll_result,
    }
