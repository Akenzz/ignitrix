"""FastMCP server exposing factory operations for BharatAuto ColdGuard."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import requests

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

try:
    from fastmcp import FastMCP
except Exception:  # pragma: no cover - fallback import path for alternate package layouts
    from mcp.server.fastmcp import FastMCP

from aiml.agent_runtime import post_json
from aiml.shared import (
    as_float,
    as_int,
    database_path,
    deadline_eta_hours,
    execute_write,
    fetch_all,
    fetch_one,
    machine_tooling,
    reports_path,
    env_value,
    sqlite_connection,
    utc_now_iso,
)


mcp = FastMCP("BharatAuto ColdGuard MCP")


def _row_or_error(row: dict[str, Any] | None, error_message: str) -> dict[str, Any]:
    """Return a row or a uniform error payload when the row is missing."""

    if row is None:
        return {"error": error_message}
    return row


def _machine_row(machine_id: str) -> dict[str, Any] | None:
    """Fetch a machine row by identifier."""

    return fetch_one("SELECT * FROM machines WHERE id = ?", (machine_id,))


def _job_row(job_id: str) -> dict[str, Any] | None:
    """Fetch a job row by identifier."""

    return fetch_one("SELECT * FROM jobs WHERE id = ?", (job_id,))


def _inventory_row(sku_id: str) -> dict[str, Any] | None:
    """Fetch an inventory row by SKU identifier."""

    return fetch_one("SELECT * FROM inventory WHERE sku_id = ?", (sku_id,))


def _supplier_row(supplier_id: str) -> dict[str, Any] | None:
    """Fetch a supplier row by identifier."""

    return fetch_one("SELECT * FROM suppliers WHERE id = ?", (supplier_id,))


@mcp.tool()
def get_machine_status(machine_id: str) -> dict[str, Any]:
    """Return the current machine status, sensor readings, and active job."""

    machine = _machine_row(machine_id)
    if machine is None:
        return {"error": f"Machine {machine_id} not found"}
    return {
        "machine_id": machine["id"],
        "name": machine["name"],
        "type": machine["type"],
        "status": machine["status"],
        "health_score": machine["health_score"],
        "tooling_type": machine["tooling_type"],
        "location": machine["location"],
        "active_job_id": machine.get("active_job_id"),
        "last_maintenance": machine.get("last_maintenance"),
        "last_sensor_timestamp": machine.get("last_sensor_timestamp"),
        "current_anomaly_score": machine.get("current_anomaly_score", 0.0),
        "readings": {
            "spindle_vibration_rms": machine.get("spindle_vibration_rms"),
            "motor_torque_current": machine.get("motor_torque_current"),
            "spindle_temp": machine.get("spindle_temp"),
            "cutting_force_variance": machine.get("cutting_force_variance"),
            "coolant_flow_rate": machine.get("coolant_flow_rate"),
            "axis_position_error": machine.get("axis_position_error"),
            "spindle_speed_deviation": machine.get("spindle_speed_deviation"),
            "power_consumption_delta": machine.get("power_consumption_delta"),
        },
    }


@mcp.tool()
def schedule_maintenance(machine_id: str, start_time: str, duration_hrs: float, reason: str) -> dict[str, Any]:
    """Create a maintenance record while checking for machine conflicts."""

    machine = _machine_row(machine_id)
    if machine is None:
        return {"scheduled": False, "conflicts": [f"Machine {machine_id} not found"], "job_id": None}

    conflicts: list[str] = []
    active_job_id = machine.get("active_job_id")
    if active_job_id:
        conflicts.append(f"active_job:{active_job_id}")

    overlapping_maintenance = fetch_all(
        """
        SELECT id, machine_id, start_time, duration_hrs
        FROM maintenance_schedule
        WHERE machine_id = ? AND status IN ('scheduled', 'in_progress')
        """,
        (machine_id,),
    )
    if overlapping_maintenance:
        conflicts.extend([f"maintenance:{row['id']}" for row in overlapping_maintenance])

    record_status = "scheduled" if not conflicts else "conflict_review"
    with sqlite_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO maintenance_schedule (machine_id, start_time, duration_hrs, reason, status, technician_id)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (machine_id, start_time, duration_hrs, reason, record_status, None),
        )
        conn.commit()
        maintenance_id = cursor.lastrowid

    return {
        "scheduled": not conflicts,
        "conflicts": conflicts,
        "job_id": active_job_id,
        "maintenance_id": maintenance_id,
        "start_time": start_time,
        "duration_hrs": duration_hrs,
        "reason": reason,
    }


@mcp.tool()
def halt_production_job(job_id: str, reason: str, safe_stop: bool = True) -> dict[str, Any]:
    """Halt a production job and record the stop time and scrap estimate."""

    job = _job_row(job_id)
    if job is None:
        return {"error": f"Job {job_id} not found"}

    halted_at = utc_now_iso()
    units_completed = int(job["units_completed"])
    scrap_count = int(max(0, units_completed * (0.01 if safe_stop else 0.06)))
    execute_write(
        """
        UPDATE jobs
        SET status = 'halted', halt_reason = ?, halted_at = ?
        WHERE id = ?
        """,
        (reason, halted_at, job_id),
    )
    execute_write("UPDATE machines SET status = 'halted' WHERE id = ?", (job["machine_id"],))

    return {
        "job_id": job_id,
        "halted_at": halted_at,
        "units_completed": units_completed,
        "scrap_count": scrap_count,
        "safe_stop": safe_stop,
    }


@mcp.tool()
def reassign_job(job_id: str, target_machine_id: str) -> dict[str, Any]:
    """Move a job to a healthier machine when tooling and capacity permit."""

    job = _job_row(job_id)
    target_machine = _machine_row(target_machine_id)
    if job is None:
        return {"error": f"Job {job_id} not found"}
    if target_machine is None:
        return {"error": f"Target machine {target_machine_id} not found"}

    required_tooling = job.get("tooling_required") or machine_tooling(job["product_type"])
    conflicts: list[str] = []
    if target_machine["tooling_type"] != required_tooling and target_machine["tooling_type"] != "general":
        conflicts.append("tooling_mismatch")
    if target_machine.get("active_job_id"):
        conflicts.append(f"occupied_by:{target_machine['active_job_id']}")
    if target_machine["status"] not in {"running", "idle"}:
        conflicts.append(f"status:{target_machine['status']}")

    if conflicts:
        return {
            "reassigned": False,
            "conflicts": conflicts,
            "new_eta_hours": None,
            "target_machine_id": target_machine_id,
        }

    old_machine_id = job["machine_id"]
    remaining_units = max(0, int(job["units_total"]) - int(job["units_completed"]))
    hourly_rate = 110.0 if "milling" in required_tooling else 95.0 if "turning" in required_tooling else 85.0
    new_eta_hours = deadline_eta_hours(remaining_units, float(target_machine["health_score"]), hourly_rate)

    execute_write("UPDATE jobs SET machine_id = ? WHERE id = ?", (target_machine_id, job_id))
    execute_write("UPDATE machines SET active_job_id = NULL WHERE id = ?", (old_machine_id,))
    execute_write("UPDATE machines SET active_job_id = ? WHERE id = ?", (job_id, target_machine_id))

    return {
        "reassigned": True,
        "job_id": job_id,
        "target_machine_id": target_machine_id,
        "new_eta_hours": round(new_eta_hours, 2),
        "required_tooling": required_tooling,
    }


@mcp.tool()
def get_inventory_level(sku_id: str) -> dict[str, Any]:
    """Return inventory quantity, burn rate, and reorder information."""

    inventory = _inventory_row(sku_id)
    if inventory is None:
        return {"error": f"Inventory item {sku_id} not found"}
    days_remaining = inventory["qty_on_hand"] / max(1.0, inventory["daily_burn_rate"])
    return {
        "sku_id": sku_id,
        "qty_on_hand": inventory["qty_on_hand"],
        "daily_burn_rate": inventory["daily_burn_rate"],
        "days_remaining": round(days_remaining, 2),
        "reorder_point": inventory["reorder_point"],
        "unit_cost": inventory["unit_cost"],
        "category": inventory["category"],
    }


@mcp.tool()
def get_supplier_eta(supplier_id: str, sku_id: str, qty: int) -> dict[str, Any]:
    """Return supplier ETA, reliability, and alternate sourcing options."""

    supplier = _supplier_row(supplier_id)
    if supplier is None:
        return {"error": f"Supplier {supplier_id} not found"}

    relation = fetch_one(
        "SELECT lead_time_days, unit_price FROM supplier_skus WHERE supplier_id = ? AND sku_id = ?",
        (supplier_id, sku_id),
    )
    performance = fetch_one(
        "SELECT on_time_delivery_rate, defect_rate FROM supplier_performance WHERE supplier_id = ? AND sku_id = ?",
        (supplier_id, sku_id),
    )
    if relation is None:
        return {"error": f"Supplier {supplier_id} does not currently stock {sku_id}"}

    alternate_suppliers = fetch_all(
        """
        SELECT s.id, s.name, ss.lead_time_days, s.reliability_score
        FROM supplier_skus ss
        JOIN suppliers s ON s.id = ss.supplier_id
        WHERE ss.sku_id = ? AND s.id != ?
        ORDER BY s.reliability_score DESC, ss.lead_time_days ASC
        LIMIT 3
        """,
        (sku_id, supplier_id),
    )
    reliability = performance["on_time_delivery_rate"] if performance else supplier["reliability_score"]
    lead_time_days = float(relation["lead_time_days"] + max(0, qty - 100) * 0.01)
    return {
        "supplier_id": supplier_id,
        "sku_id": sku_id,
        "lead_time_days": round(lead_time_days, 2),
        "reliability_score": round(float(reliability), 3),
        "alternate_suppliers": alternate_suppliers,
        "unit_price": relation["unit_price"],
    }


@mcp.tool()
def trigger_reorder(sku_id: str, qty: int, supplier_id: str, priority: str) -> dict[str, Any]:
    """Create a purchase order for the requested SKU and quantity."""

    inventory = _inventory_row(sku_id)
    if inventory is None:
        return {"error": f"Inventory item {sku_id} not found"}

    supplier_eta = get_supplier_eta(supplier_id, sku_id, qty)
    if supplier_eta.get("error"):
        return supplier_eta

    po_number = f"PO-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{sku_id[-4:]}"
    requires_approval = 1 if priority == "emergency" else 0
    expected_delivery = (datetime.now(timezone.utc) + timedelta(days=supplier_eta["lead_time_days"])).date().isoformat()
    estimated_cost = float(qty * supplier_eta["unit_price"])

    with sqlite_connection() as conn:
        conn.execute(
            """
            INSERT INTO purchase_orders (
                po_number, sku_id, supplier_id, qty, priority, status, requires_approval,
                expected_delivery, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                po_number,
                sku_id,
                supplier_id,
                qty,
                priority,
                "created",
                requires_approval,
                expected_delivery,
                utc_now_iso(),
            ),
        )
        conn.commit()

    return {
        "po_number": po_number,
        "expected_delivery": expected_delivery,
        "estimated_cost": round(estimated_cost, 2),
        "requires_approval": bool(requires_approval),
        "priority": priority,
    }


@mcp.tool()
def notify_supervisor(message: str, severity: str, channel: str = "whatsapp") -> dict[str, Any]:
    """Persist an escalation and forward it to the Java webhook."""

    created_at = utc_now_iso()
    with sqlite_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO escalations (machine_id, message, severity, channel, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (None, message, severity, channel, "pending", created_at),
        )
        conn.commit()
        escalation_id = cursor.lastrowid

    backend_url = env_value("JAVA_BACKEND_URL", "http://localhost:8080")
    payload = {"message": message, "severity": severity, "channel": channel}
    delivered = False
    response_payload: dict[str, Any] | None = None
    try:
        response_payload = post_json(f"{backend_url.rstrip('/')}/api/escalate", payload, timeout=20.0)
        delivered = True
    except Exception as exc:  # pragma: no cover - external webhook failure path
        response_payload = {"error": str(exc)}

    return {
        "escalation_id": escalation_id,
        "delivered": delivered,
        "response_timeout_sec": 240,
        "response": response_payload,
    }


@mcp.tool()
def file_incident_report(incident_id: str, include_agent_trace: bool = True) -> dict[str, Any]:
    """Compile an incident report and persist it as JSON under reports/."""

    incident = fetch_one("SELECT * FROM incidents WHERE id = ?", (incident_id,))
    if incident is None:
        return {"error": f"Incident {incident_id} not found"}

    machine = fetch_one("SELECT * FROM machines WHERE id = ?", (incident.get("machine_id"),)) if incident.get("machine_id") else None
    sku = _inventory_row(incident["sku_id"]) if incident.get("sku_id") else None
    agent_logs = fetch_all("SELECT * FROM agent_logs WHERE incident_id = ? ORDER BY created_at ASC", (incident_id,)) if include_agent_trace else []
    related_escalations = []
    if incident.get("machine_id"):
        related_escalations = fetch_all(
            "SELECT * FROM escalations WHERE machine_id = ? ORDER BY created_at ASC",
            (incident["machine_id"],),
        )

    payload = {
        "incident": incident,
        "machine": machine,
        "inventory_item": sku,
        "related_escalations": related_escalations,
        "agent_logs": agent_logs,
        "summary": {
            "severity": incident["severity"],
            "status": incident["status"],
            "financial_impact_inr": incident["financial_impact_inr"],
            "event_count": len(agent_logs) + len(related_escalations) + (1 if machine else 0) + (1 if sku else 0),
        },
        "generated_at": utc_now_iso(),
    }
    report_file = reports_path() / f"{incident_id}.json"
    report_file.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")

    reflexion_result: dict[str, Any] | None = None
    if incident.get("status") in {"resolved", "rejected", "failed"}:
        try:
            from aiml.memory.reflexion_graph import run_reflexion

            reflexion_result = run_reflexion(
                payload,
                sensor_history=payload.get("sensor_history"),
                action_taken=payload.get("agent_logs"),
                outcome=incident.get("status"),
            )
        except Exception as exc:  # pragma: no cover - reflexion should never block reporting
            reflexion_result = {"error": str(exc)}
    return {
        "report_path": str(report_file),
        "filed_at": payload["generated_at"],
        "event_count": payload["summary"]["event_count"],
        "reflexion": reflexion_result,
    }


def main() -> None:
    """Run the MCP server on the SSE transport."""

    try:
        mcp.run(transport="sse", host="0.0.0.0", port=8001)
    except TypeError:
        mcp.run()


if __name__ == "__main__":
    main()
