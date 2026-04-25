"""Realtime CNC sensor simulator for BharatAuto ColdGuard."""

from __future__ import annotations

import asyncio
import json
import sys
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import uvicorn


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.model_runtime import predict_equipment, predict_production, demo_mode_enabled
from aiml.shared import MACHINE_IDS, bool_env, database_path, execute_write, fetch_all, fetch_one, sqlite_connection, utc_now_iso


APP = FastAPI(title="BharatAuto ColdGuard Sensor Simulator")
INJECT_ANOMALY_MACHINE: str | None = None
CLIENTS: set[WebSocket] = set()
STATE_LOCK = asyncio.Lock()


@dataclass
class MachineState:
    """Hold the live simulation state for a single machine."""

    machine_id: str
    baseline: dict[str, float]
    progress: float = 0.0
    production_context: dict[str, Any] = field(default_factory=dict)
    last_message: dict[str, Any] | None = None


SIM_STATE: dict[str, Any] = {
    "cycle": 0,
    "machines": {},
    "demo_overrides": {},
    "cycles_to_peak": 20,
}


def _initial_production_context(machine_id: str, active_job_id: str | None) -> dict[str, Any]:
    """Create a stable production feature context for a machine."""

    job = fetch_one("SELECT * FROM jobs WHERE id = ?", (active_job_id,)) if active_job_id else None
    rng = np.random.default_rng(abs(hash(machine_id)) % 2**32)
    return {
        "job_id": active_job_id,
        "machine_id": machine_id,
        "operator_shift_hours": int(rng.integers(1, 13)),
        "material_grade_match": int(rng.choice([0, 1], p=[0.18, 0.82])),
        "tool_age_cycles": int(rng.integers(20, 450)),
        "setup_deviation": float(np.clip(rng.normal(0.08, 0.03), 0.001, 0.5)),
        "last_batch_reject_rate": float(np.clip(rng.beta(2.0, 10.0) * 0.2, 0.0, 0.25)),
        "ambient_temp": float(np.clip(rng.normal(30.0, 2.5), 22, 38)),
        "job_complexity_score": int(rng.integers(1, 11)),
        "oem_customer": job["oem_customer"] if job else None,
    }


def _baseline_for_machine(machine_id: str, index: int) -> dict[str, float]:
    """Create a slightly unique normal baseline for each machine."""

    offset = (index % 4) * 0.05
    return {
        "spindle_vibration_rms": 2.85 + offset,
        "motor_torque_current": 105.5 + index * 0.4,
        "spindle_temp": 55.5 + index * 0.2,
        "cutting_force_variance": 0.05 + index * 0.001,
        "coolant_flow_rate": 20.2 - offset,
        "axis_position_error": 0.003 + index * 0.00005,
        "spindle_speed_deviation": 1.0 + index * 0.03,
        "power_consumption_delta": 0.0 + index * 0.08,
    }


def _blend(normal_value: float, anomaly_value: float, progress: float) -> float:
    """Blend a normal value toward an anomalous target using a smooth ramp."""

    smooth = progress**1.4
    return float(normal_value + (anomaly_value - normal_value) * smooth)


def _generate_readings(state: MachineState, anomaly_machine: str | None) -> dict[str, float]:
    """Generate one sensor snapshot for a machine."""

    rng = np.random.default_rng(abs(hash((state.machine_id, SIM_STATE["cycle"]))) % 2**32)
    anomaly_progress = state.progress if anomaly_machine == state.machine_id else 0.0
    noise = {
        "spindle_vibration_rms": rng.normal(0.0, 0.08),
        "motor_torque_current": rng.normal(0.0, 1.5),
        "spindle_temp": rng.normal(0.0, 0.8),
        "cutting_force_variance": rng.normal(0.0, 0.003),
        "coolant_flow_rate": rng.normal(0.0, 0.25),
        "axis_position_error": rng.normal(0.0, 0.0002),
        "spindle_speed_deviation": rng.normal(0.0, 0.08),
        "power_consumption_delta": rng.normal(0.0, 0.9),
    }
    anomaly_targets = {
        "spindle_vibration_rms": 8.0,
        "motor_torque_current": 160.0,
        "spindle_temp": 95.0,
        "cutting_force_variance": 0.25,
        "coolant_flow_rate": 8.0,
        "axis_position_error": 0.04,
        "spindle_speed_deviation": 15.0,
        "power_consumption_delta": 40.0,
    }
    normal_targets = state.baseline
    readings = {
        key: _blend(normal_targets[key], anomaly_targets[key], anomaly_progress) + noise[key]
        for key in normal_targets
    }
    return {
        "spindle_vibration_rms": float(np.clip(readings["spindle_vibration_rms"], 2.0, 8.0)),
        "motor_torque_current": float(np.clip(readings["motor_torque_current"], 90.0, 160.0)),
        "spindle_temp": float(np.clip(readings["spindle_temp"], 44.0, 95.0)),
        "cutting_force_variance": float(np.clip(readings["cutting_force_variance"], 0.02, 0.25)),
        "coolant_flow_rate": float(np.clip(readings["coolant_flow_rate"], 8.0, 22.0)),
        "axis_position_error": float(np.clip(readings["axis_position_error"], 0.001, 0.04)),
        "spindle_speed_deviation": float(np.clip(readings["spindle_speed_deviation"], 0.5, 15.0)),
        "power_consumption_delta": float(np.clip(readings["power_consumption_delta"], -5.0, 40.0)),
    }


def _production_features(state: MachineState, equipment_score: float, machine_health: float) -> dict[str, Any]:
    """Build production features from the machine context and equipment health."""

    context = dict(state.production_context)
    context["machine_health_score"] = float(np.clip(machine_health, 0.05, 0.99))
    if context.get("job_id") == "JOB-441" and SIM_STATE["demo_overrides"].get("JOB-441_scrap_probability") is not None:
        context["override_probability"] = float(SIM_STATE["demo_overrides"]["JOB-441_scrap_probability"])
    return context


def _write_machine_state(machine_id: str, readings: dict[str, float], score: float, health: float, timestamp: str) -> None:
    """Persist the latest machine telemetry into SQLite."""

    execute_write(
        """
        UPDATE machines
        SET spindle_vibration_rms = ?, motor_torque_current = ?, spindle_temp = ?, cutting_force_variance = ?,
            coolant_flow_rate = ?, axis_position_error = ?, spindle_speed_deviation = ?, power_consumption_delta = ?,
            current_anomaly_score = ?, health_score = ?, last_sensor_timestamp = ?, status = 'running'
        WHERE id = ?
        """,
        (
            readings["spindle_vibration_rms"],
            readings["motor_torque_current"],
            readings["spindle_temp"],
            readings["cutting_force_variance"],
            readings["coolant_flow_rate"],
            readings["axis_position_error"],
            readings["spindle_speed_deviation"],
            readings["power_consumption_delta"],
            score,
            health,
            timestamp,
            machine_id,
        ),
    )


async def _broadcast(payload: dict[str, Any]) -> None:
    """Send a payload to all connected websocket clients."""

    message = json.dumps(payload, default=str)
    stale: list[WebSocket] = []
    for client in list(CLIENTS):
        try:
            await client.send_text(message)
        except Exception:
            stale.append(client)
    for client in stale:
        CLIENTS.discard(client)


async def _simulation_loop() -> None:
    """Run the continuous sensor simulation and broadcast each reading."""

    while True:
        async with STATE_LOCK:
            SIM_STATE["cycle"] += 1
            timestamp = utc_now_iso()
            anomaly_machine = INJECT_ANOMALY_MACHINE
            for machine_id, state in SIM_STATE["machines"].items():
                if anomaly_machine == machine_id:
                    state.progress = min(1.0, state.progress + 1.0 / SIM_STATE["cycles_to_peak"])
                elif state.progress > 0.0 and machine_id == anomaly_machine:
                    state.progress = min(1.0, state.progress)

                readings = _generate_readings(state, anomaly_machine)
                equipment = predict_equipment(readings)
                machine_health = float(np.clip(1.0 - equipment["anomaly_score"] * 0.85, 0.05, 0.99))
                production_features = _production_features(state, equipment["anomaly_score"], machine_health)
                production = predict_production(production_features)
                if state.production_context.get("job_id") == "JOB-441" and "JOB-441_scrap_probability" in SIM_STATE["demo_overrides"]:
                    production["scrap_probability"] = float(SIM_STATE["demo_overrides"]["JOB-441_scrap_probability"])
                    production["risk_level"] = "high"

                payload = {
                    "timestamp": timestamp,
                    "machine_id": machine_id,
                    "readings": readings,
                    "ml_scores": {
                        "equipment_anomaly_score": equipment["anomaly_score"],
                        "equipment_failure_predicted": equipment["failure_predicted"],
                        "production_scrap_probability": production["scrap_probability"],
                    },
                    "active_job_id": state.production_context.get("job_id"),
                    "active_job": state.production_context.get("job_id"),
                }
                state.last_message = payload
                _write_machine_state(machine_id, readings, equipment["anomaly_score"], machine_health, timestamp)
                await _broadcast(payload)

        await asyncio.sleep(5)


def _load_state_from_db() -> None:
    """Initialize the in-memory simulation state from the current database."""

    machines = fetch_all("SELECT id, active_job_id, health_score FROM machines ORDER BY id")
    for index, machine in enumerate(machines):
        machine_id = machine["id"]
        SIM_STATE["machines"][machine_id] = MachineState(
            machine_id=machine_id,
            baseline=_baseline_for_machine(machine_id, index),
            production_context=_initial_production_context(machine_id, machine.get("active_job_id")),
        )
    SIM_STATE["cycles_to_peak"] = 18 if demo_mode_enabled() else 20


@APP.on_event("startup")
async def _startup() -> None:
    """Load initial state and start the simulation background task."""

    _load_state_from_db()
    asyncio.create_task(_simulation_loop())


@APP.websocket("/ws")
async def websocket_stream(websocket: WebSocket) -> None:
    """Expose the raw sensor stream to websocket subscribers."""

    await websocket.accept()
    CLIENTS.add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        CLIENTS.discard(websocket)


@APP.get("/simulate/status")
async def simulate_status() -> dict[str, Any]:
    """Return the latest status snapshot for all machines."""

    machines = [state.last_message for state in SIM_STATE["machines"].values() if state.last_message]
    return {
        "cycle": SIM_STATE["cycle"],
        "demo_mode": demo_mode_enabled(),
        "inject_anomaly_machine": INJECT_ANOMALY_MACHINE,
        "machines": machines,
        "demo_overrides": SIM_STATE["demo_overrides"],
    }


@APP.get("/simulate/trigger-anomaly/{machine_id}")
async def trigger_anomaly(machine_id: str) -> dict[str, Any]:
    """Start the gradual degradation process for a specific machine."""

    global INJECT_ANOMALY_MACHINE
    INJECT_ANOMALY_MACHINE = machine_id
    if machine_id in SIM_STATE["machines"]:
        SIM_STATE["machines"][machine_id].progress = 0.0
    SIM_STATE["cycles_to_peak"] = 18 if demo_mode_enabled() else 20
    return {"triggered": True, "machine_id": machine_id, "cycles_to_peak": SIM_STATE["cycles_to_peak"]}


@APP.post("/demo/trigger-cascade")
async def trigger_cascade() -> dict[str, Any]:
    """Inject the full demo cascade across equipment, production, and supply chain."""

    global INJECT_ANOMALY_MACHINE
    INJECT_ANOMALY_MACHINE = "M7"
    SIM_STATE["cycles_to_peak"] = 18 if demo_mode_enabled() else 20
    if "M7" in SIM_STATE["machines"]:
        SIM_STATE["machines"]["M7"].progress = 0.0

    SIM_STATE["demo_overrides"]["JOB-441_scrap_probability"] = 0.72
    SIM_STATE["demo_overrides"]["SKU-BEARING-7204_days_remaining"] = 3.0
    SIM_STATE["demo_overrides"]["SKU-BEARING-7204_lead_time_days"] = 9.0

    execute_write("UPDATE inventory SET qty_on_hand = CAST(daily_burn_rate * 3 AS INTEGER) WHERE sku_id = ?", ("SKU-BEARING-7204",))
    execute_write("UPDATE supplier_skus SET lead_time_days = ? WHERE sku_id = ?", (9.0, "SKU-BEARING-7204"))
    return {
        "triggered": True,
        "anomaly_machine": "M7",
        "job_id": "JOB-441",
        "sku_id": "SKU-BEARING-7204",
        "demo_overrides": SIM_STATE["demo_overrides"],
    }


def main() -> None:
    """Run the simulator API on port 8765."""

    uvicorn.run(APP, host="0.0.0.0", port=8765, log_level="info")


if __name__ == "__main__":
    main()
