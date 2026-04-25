"""Supply chain agent for stockout prevention."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.agent_runtime import run_groq_tool_loop, tool_schema
from aiml.mcp.mcp_server import file_incident_report, get_inventory_level, get_supplier_eta, notify_supervisor, trigger_reorder
from aiml.shared import as_float, fetch_all, fetch_one


SYSTEM_PROMPT = (
    "You are the Supply Chain Agent for Bharat Auto Components. You prevent production line stoppages caused by material stockouts. "
    "When stockout probability is high, check supplier ETAs, find the best supplier, and trigger reorders. If days_until_stockout < 5 AND "
    "lead_time > days_remaining, this is a CRITICAL situation — escalate to supervisor immediately. Consider shared_sku_contention — if multiple "
    "jobs compete for the same SKU, order more buffer stock."
)


def _best_supplier_for_sku(sku_id: str) -> str | None:
    """Choose the best available supplier for a SKU using local DB data."""

    row = fetch_one(
        """
        SELECT supplier_id
        FROM supplier_skus
        WHERE sku_id = ?
        ORDER BY lead_time_days ASC
        LIMIT 1
        """,
        (sku_id,),
    )
    return row["supplier_id"] if row else None


def _fallback_actions(sku_id: str, stockout_probability: float, days_until_stockout: float) -> dict[str, Any]:
    """Execute a deterministic supply chain response when Groq is unavailable."""

    actions: list[dict[str, Any]] = []
    reasoning = [f"Stockout probability for {sku_id} is {stockout_probability:.2f}."]
    inventory = get_inventory_level(sku_id)
    actions.append({"tool": "get_inventory_level", "result": inventory})

    supplier_id = _best_supplier_for_sku(sku_id)
    if supplier_id:
        eta = get_supplier_eta(supplier_id, sku_id, qty=240)
        actions.append({"tool": "get_supplier_eta", "result": eta})
        if days_until_stockout < 5 and eta.get("lead_time_days", 999) > days_until_stockout:
            escalation = notify_supervisor(
                message=f"Stockout risk on {sku_id}: {days_until_stockout:.1f} days remaining and lead time exceeds coverage.",
                severity="critical",
                channel="whatsapp",
            )
            actions.append({"tool": "notify_supervisor", "result": escalation})
            reasoning.append("Lead time exceeded remaining coverage, so the event was escalated immediately.")

        reorder = trigger_reorder(
            sku_id=sku_id,
            qty=max(240, int((14 - days_until_stockout) * 25)),
            supplier_id=supplier_id,
            priority="emergency" if stockout_probability > 0.75 else "high",
        )
        actions.append({"tool": "trigger_reorder", "result": reorder})
        reasoning.append("Placed reorder with additional buffer stock for shared contention.")
    else:
        escalation = notify_supervisor(
            message=f"No supplier link found for {sku_id}; manual procurement action needed.",
            severity="high",
            channel="whatsapp",
        )
        actions.append({"tool": "notify_supervisor", "result": escalation})

    report = file_incident_report(incident_id="INC-1003", include_agent_trace=True)
    actions.append({"tool": "file_incident_report", "result": report})

    return {
        "reasoning_trace": " ".join(reasoning),
        "actions_taken": actions,
        "status": "completed",
    }


def run_supplychain_agent(sku_id: str, stockout_probability: float, days_until_stockout: float) -> dict[str, Any]:
    """Run the supply chain agent loop and return the decision trace."""

    stockout_probability = as_float(stockout_probability)
    days_until_stockout = as_float(days_until_stockout)
    user_prompt = f"sku_id={sku_id}; stockout_probability={stockout_probability:.4f}; days_until_stockout={days_until_stockout:.2f}"
    tools = [
        tool_schema(
            "get_inventory_level",
            "Return current stock and days remaining for a SKU.",
            {
                "type": "object",
                "properties": {"sku_id": {"type": "string"}},
                "required": ["sku_id"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "get_supplier_eta",
            "Retrieve supplier lead time and alternates for a SKU.",
            {
                "type": "object",
                "properties": {
                    "supplier_id": {"type": "string"},
                    "sku_id": {"type": "string"},
                    "qty": {"type": "integer"},
                },
                "required": ["supplier_id", "sku_id", "qty"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "trigger_reorder",
            "Create a purchase order for a SKU.",
            {
                "type": "object",
                "properties": {
                    "sku_id": {"type": "string"},
                    "qty": {"type": "integer"},
                    "supplier_id": {"type": "string"},
                    "priority": {"type": "string"},
                },
                "required": ["sku_id", "qty", "supplier_id", "priority"],
                "additionalProperties": False,
            },
        ),
        tool_schema(
            "notify_supervisor",
            "Escalate a critical stockout event to the supervisor channel.",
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
            "Generate an incident report for the stockout event.",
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
            "get_inventory_level": get_inventory_level,
            "get_supplier_eta": get_supplier_eta,
            "trigger_reorder": trigger_reorder,
            "notify_supervisor": notify_supervisor,
            "file_incident_report": file_incident_report,
        },
    )
    if result["status"] == "fallback":
        return _fallback_actions(sku_id, stockout_probability, days_until_stockout)
    return result
