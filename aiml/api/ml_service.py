"""FastAPI service that exposes model predictions and agent routing to Java."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from typing import Any

import uvicorn
import websockets
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.agents.maintenance_agent import run_maintenance_agent
from aiml.agents.orchestrator_agent import run_orchestrator
from aiml.agents.production_agent import run_production_agent
from aiml.agents.supplychain_agent import run_supplychain_agent
from aiml.model_runtime import predict_equipment, predict_production, predict_supplychain
from aiml.shared import EQUIPMENT_FEATURES, PRODUCTION_FEATURES, SUPPLYCHAIN_FEATURES, fetch_all


APP = FastAPI(title="BharatAuto ColdGuard ML Service")
CLIENTS: set[WebSocket] = set()


class EquipmentRequest(BaseModel):
    """Request body for the equipment prediction endpoint."""

    machine_id: str
    readings: dict[str, float]


class ProductionRequest(BaseModel):
    """Request body for the production prediction endpoint."""

    job_id: str
    machine_id: str
    features: dict[str, float]


class SupplyChainRequest(BaseModel):
    """Request body for the supply chain prediction endpoint."""

    sku_id: str
    features: dict[str, float]


class AgentRunRequest(BaseModel):
    """Request body for the generic agent run endpoint."""

    agent_type: str = Field(pattern="^(maintenance|production|supplychain|orchestrator)$")
    params: dict[str, Any] = Field(default_factory=dict)


async def _broadcast(message: str) -> None:
    """Send a message to all connected frontend websocket clients."""

    stale: list[WebSocket] = []
    for client in list(CLIENTS):
        try:
            await client.send_text(message)
        except Exception:
            stale.append(client)
    for client in stale:
        CLIENTS.discard(client)


async def _bridge_sensor_stream() -> None:
    """Continuously forward the simulator websocket stream to connected clients."""

    while True:
        try:
            async with websockets.connect("ws://localhost:8765/ws") as websocket:
                while True:
                    message = await websocket.recv()
                    await _broadcast(message)
        except Exception:
            await asyncio.sleep(2)


@APP.on_event("startup")
async def _startup() -> None:
    """Start the websocket bridge task when the service boots."""

    asyncio.create_task(_bridge_sensor_stream())


@APP.post("/predict/equipment")
async def predict_equipment_endpoint(request: EquipmentRequest) -> dict[str, Any]:
    """Predict equipment anomaly and failure risk for a single machine."""

    payload = predict_equipment(request.readings)
    return payload


@APP.post("/predict/production")
async def predict_production_endpoint(request: ProductionRequest) -> dict[str, Any]:
    """Predict batch scrap risk for a production job."""

    payload = predict_production(request.features)
    return payload


@APP.post("/predict/supplychain")
async def predict_supplychain_endpoint(request: SupplyChainRequest) -> dict[str, Any]:
    """Predict stockout risk and reorder quantity for a SKU."""

    payload = predict_supplychain(request.features)
    return payload


@APP.post("/agent/run")
async def agent_run_endpoint(request: AgentRunRequest) -> dict[str, Any]:
    """Run one of the specialist agents or the orchestrator."""

    if request.agent_type == "maintenance":
        result = run_maintenance_agent(**request.params)
    elif request.agent_type == "production":
        result = run_production_agent(**request.params)
    elif request.agent_type == "supplychain":
        result = run_supplychain_agent(**request.params)
    else:
        result = run_orchestrator(request.params.get("all_scores", request.params))
    return result


@APP.get("/fleet/status")
async def fleet_status() -> dict[str, Any]:
    """Return the latest machine statuses from SQLite."""

    machines = fetch_all(
        """
        SELECT id AS machine_id, name, type, status, health_score, tooling_type, location,
               last_maintenance, active_job_id, current_anomaly_score, last_sensor_timestamp,
               spindle_vibration_rms, motor_torque_current, spindle_temp, cutting_force_variance,
               coolant_flow_rate, axis_position_error, spindle_speed_deviation, power_consumption_delta
        FROM machines
        ORDER BY id
        """
    )
    for machine in machines:
        machine["active_job"] = machine.get("active_job_id")
    return {"machines": machines}


@APP.websocket("/ws/sensor-stream")
async def websocket_sensor_stream(websocket: WebSocket) -> None:
    """Expose the forwarded sensor stream to frontend websocket clients."""

    await websocket.accept()
    CLIENTS.add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        CLIENTS.discard(websocket)


def main() -> None:
    """Run the ML service on port 8000."""

    uvicorn.run(APP, host="0.0.0.0", port=8000, log_level="info")


if __name__ == "__main__":
    main()
