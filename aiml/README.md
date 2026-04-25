# BharatAuto ColdGuard — ML/AI Service API Reference

> **For backend developers integrating the Java Spring Boot service with the Python ML layer.**  
> All services run locally. No cloud infrastructure is required for dev/demo.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Running the Services](#running-the-services)
3. [Service 1: ML API (Port 8000)](#service-1-ml-api-port-8000)
   - [GET /fleet/status](#get-fleetstatus)
   - [POST /predict/equipment](#post-predictequipment)
   - [POST /predict/production](#post-predictproduction)
   - [POST /predict/supplychain](#post-predictsupplychain)
   - [POST /agent/run](#post-agentrun)
   - [WS /ws/sensor-stream](#ws-wssensor-stream)
4. [Service 2: Sensor Simulator (Port 8765)](#service-2-sensor-simulator-port-8765)
   - [GET /simulate/status](#get-simulatestatus)
   - [GET /simulate/trigger-anomaly/{machine_id}](#get-simulatetrigger-anomalymachine_id)
   - [POST /demo/trigger-cascade](#post-demotrigger-cascade)
   - [WS /ws](#ws-ws)
5. [Agent Behaviour Reference](#agent-behaviour-reference)
6. [Integration Notes for Java Backend](#integration-notes-for-java-backend)
7. [Verified Test Results](#verified-test-results)

---

## Architecture Overview

```
Java Spring Boot (port 8080)
        │
        ├──► POST /predict/*      ──► ML API (FastAPI, port 8000)
        ├──► POST /agent/run      ──► ML API (FastAPI, port 8000)
        ├──► GET  /fleet/status   ──► ML API (FastAPI, port 8000)
        └──► WS   /ws/sensor-stream ► ML API bridges ──► Simulator WS
                                                              │
                                             Sensor Simulator (port 8765)
                                             ├── GET /simulate/status
                                             ├── GET /simulate/trigger-anomaly/{id}
                                             └── POST /demo/trigger-cascade
```

- **ML API** (`aiml/api/ml_service.py`) — FastAPI on port 8000. Entry point for all Java backend calls.
- **Sensor Simulator** (`aiml/simulator/sensor_simulator.py`) — FastAPI on port 8765. Produces live CNC sensor data and ML scores every 5 seconds. The ML API bridges its WebSocket to port 8000.
- **Agents** use the Groq API (`llama-3.3-70b-versatile`) for LLM-powered decisions. If the API key is missing or rate-limited, a deterministic fallback executes automatically.

---

## Running the Services

Both services must run simultaneously. Open two separate terminals:

**Terminal 1 — ML API**
```bash
cd /path/to/ignitrix
source aiml/venv/bin/activate
uvicorn aiml.api.ml_service:APP --host 0.0.0.0 --port 8000
```

**Terminal 2 — Sensor Simulator**
```bash
cd /path/to/ignitrix
source aiml/venv/bin/activate
python aiml/simulator/sensor_simulator.py
```

Environment variables are read from `aiml/.env`:
```
GROQ_API_KEY=<your_groq_key>
JAVA_BACKEND_URL=http://localhost:8080
DB_PATH=./database/bharat_auto.db
DEMO_MODE=true
```

---

## Service 1: ML API (Port 8000)

Base URL: `http://localhost:8000`

---

### GET /fleet/status

Returns the current health snapshot of all machines from the SQLite database.

**Response `200 OK`**
```json
{
  "machines": [
    {
      "machine_id": "M1",
      "name": "CNC Mill A",
      "type": "milling",
      "status": "running",
      "health_score": 0.87,
      "tooling_type": "milling",
      "location": "Bay 1",
      "last_maintenance": "2024-01-15T10:00:00",
      "active_job_id": "JOB-101",
      "active_job": "JOB-101",
      "current_anomaly_score": 0.12,
      "last_sensor_timestamp": "2026-04-25T13:46:16+00:00",
      "spindle_vibration_rms": 2.91,
      "motor_torque_current": 106.3,
      "spindle_temp": 56.1,
      "cutting_force_variance": 0.051,
      "coolant_flow_rate": 20.1,
      "axis_position_error": 0.003,
      "spindle_speed_deviation": 1.04,
      "power_consumption_delta": 0.09
    }
    // ... up to M12
  ]
}
```

> **Note:** The `active_job` field is a copy of `active_job_id` added for frontend convenience.

---

### POST /predict/equipment

Runs the equipment anomaly model for a single machine given its sensor readings.

**Request Body**
```json
{
  "machine_id": "M7",
  "readings": {
    "spindle_vibration_rms": 3.5,
    "motor_torque_current": 112.0,
    "spindle_temp": 62.0,
    "cutting_force_variance": 0.07,
    "coolant_flow_rate": 19.5,
    "axis_position_error": 0.004,
    "spindle_speed_deviation": 1.2,
    "power_consumption_delta": 2.1
  }
}
```

> **All 8 keys in `readings` are required** — they must exactly match the names above. No extra keys. No short aliases.

**Response `200 OK`**
```json
{
  "anomaly_score": 0.23,
  "failure_predicted": false,
  "risk_level": "low"
}
```

| Field | Type | Description |
|---|---|---|
| `anomaly_score` | `float` 0–1 | Higher = more anomalous |
| `failure_predicted` | `bool` | True if classifier predicts imminent failure |
| `risk_level` | `string` | `"low"` / `"medium"` / `"high"` / `"critical"` |

**Risk thresholds:**
- `critical` ≥ 0.85
- `high` ≥ 0.65
- `medium` ≥ 0.35
- `low` < 0.35

---

### POST /predict/production

Runs the batch scrap risk model for a production job.

**Request Body**
```json
{
  "job_id": "JOB-441",
  "machine_id": "M7",
  "features": {
    "machine_health_score": 0.82,
    "operator_shift_hours": 6,
    "material_grade_match": 1,
    "tool_age_cycles": 180,
    "setup_deviation": 0.08,
    "last_batch_reject_rate": 0.04,
    "ambient_temp": 30.5,
    "job_complexity_score": 7
  }
}
```

> **All 8 keys in `features` are required.** The `machine_health_score` is typically computed as `1 - anomaly_score * 0.85`.

**Response `200 OK`**
```json
{
  "scrap_probability": 0.18,
  "risk_level": "low"
}
```

---

### POST /predict/supplychain

Runs the stockout risk model for a SKU.

**Request Body**
```json
{
  "sku_id": "SKU-BEARING-7204",
  "features": {
    "days_of_stock_remaining": 12.0,
    "supplier_lead_time_trend": 1.2,
    "open_po_coverage": 0.8,
    "demand_forecast_delta": 0.15,
    "shared_sku_contention": 0.3,
    "supplier_reliability_score": 0.9,
    "machine_availability_impact": 0.5,
    "logistics_risk_index": 0.2
  }
}
```

> **All 8 keys in `features` are required.**

**Response `200 OK`**
```json
{
  "stockout_probability": 0.11,
  "reorder_qty": 0,
  "risk_level": "low"
}
```

---

### POST /agent/run

The main agentic endpoint. Dispatches one of four AI agents that reason over the input, call internal tools, and return a full decision trace.

**Request Body**
```json
{
  "agent_type": "maintenance",
  "params": { }
}
```

`agent_type` must be one of: `maintenance`, `production`, `supplychain`, `orchestrator`

---

#### Agent: `maintenance`

Investigates a machine health alert. Checks status, inventory, schedules maintenance, or halts the job if critical.

**Params:**
```json
{
  "machine_id": "M7",
  "anomaly_score": 0.89,
  "active_job_id": "JOB-441"
}
```

| Param | Type | Required | Description |
|---|---|---|---|
| `machine_id` | `string` | ✅ | Machine ID (M1–M12) |
| `anomaly_score` | `float` | ✅ | From `/predict/equipment` |
| `active_job_id` | `string` | ❌ | Active job on that machine |

**Decision logic:**
- `anomaly_score > 0.85` → notifies supervisor first, then schedules maintenance
- `anomaly_score > 0.90` OR `spindle_temp ≥ 90°C` → halts the job with safe stop

---

#### Agent: `production`

Responds to batch scrap risk on a production job.

**Params:**
```json
{
  "job_id": "JOB-441",
  "scrap_probability": 0.78,
  "machine_id": "M7"
}
```

| Param | Type | Required | Description |
|---|---|---|---|
| `job_id` | `string` | ✅ | Production job ID |
| `scrap_probability` | `float` | ✅ | From `/predict/production` |
| `machine_id` | `string` | ✅ | Machine running the job |

**Decision logic:**
- `scrap_probability > 0.75` → halts job + files incident report + notifies supervisor
- `0.55 ≤ scrap_probability ≤ 0.75` → attempts reassignment to healthiest available machine

---

#### Agent: `supplychain`

Responds to stockout risk for a SKU.

**Params:**
```json
{
  "sku_id": "SKU-BEARING-7204",
  "stockout_probability": 0.82,
  "days_until_stockout": 3.0
}
```

| Param | Type | Required | Description |
|---|---|---|---|
| `sku_id` | `string` | ✅ | SKU identifier |
| `stockout_probability` | `float` | ✅ | From `/predict/supplychain` |
| `days_until_stockout` | `float` | ✅ | Estimated days to zero stock |

**Decision logic:**
- Checks inventory → finds best supplier → triggers reorder
- `days_until_stockout < 5` AND `supplier_lead_time > days_remaining` → critical escalation to supervisor

---

#### Agent: `orchestrator`

Evaluates all three ML score streams together, detects cascade failures, and dispatches specialist agents in the correct priority order.

**Params:**
```json
{
  "all_scores": {
    "equipment": [
      { "machine_id": "M7", "anomaly_score": 0.89, "active_job": "JOB-441" }
    ],
    "production": [
      { "job_id": "JOB-441", "scrap_probability": 0.72, "machine_id": "M7" }
    ],
    "supplychain": [
      { "sku_id": "SKU-BEARING-7204", "stockout_probability": 0.86, "days_until_stockout": 3 }
    ]
  }
}
```

**Cascade detection:** If an equipment anomaly and production failure share the same `machine_id`/`job_id`, the orchestrator flags it as a cascade event and prioritises `maintenance` before `production`.

---

#### Agent Response (all agents)

```json
{
  "reasoning_trace": "Observed anomaly score 0.89 for M7. Severity crossed critical threshold...",
  "actions_taken": [
    {
      "tool": "get_machine_status",
      "arguments": { "machine_id": "M7" },
      "result": { "health_score": 0.72, "status": "running", ... }
    },
    {
      "tool": "notify_supervisor",
      "arguments": { "message": "...", "severity": "critical", "channel": "whatsapp" },
      "result": { "notified": true, "channel": "whatsapp" }
    }
  ],
  "status": "completed"
}
```

| `status` value | Meaning |
|---|---|
| `completed` | LLM agent finished normally |
| `fallback` | Groq unavailable, deterministic logic was used |
| `max_iterations_reached` | Agent hit the 6-call loop cap |

> ⚠️ **Timeout Warning:** Agent calls can take **5–15 seconds** due to multiple LLM round-trips. Configure your Java `RestTemplate` / `WebClient` timeout to at least **20 seconds** for `/agent/run`.

---

### WS /ws/sensor-stream

The ML API bridges the Simulator's WebSocket to this endpoint. Connect your frontend or Java WebSocket client here.

**URL:** `ws://localhost:8000/ws/sensor-stream`

**Message format (JSON, pushed every ~5 seconds per machine):**
```json
{
  "timestamp": "2026-04-25T13:46:16.869450+00:00",
  "machine_id": "M7",
  "readings": {
    "spindle_vibration_rms": 3.12,
    "motor_torque_current": 108.4,
    "spindle_temp": 57.3,
    "cutting_force_variance": 0.053,
    "coolant_flow_rate": 19.8,
    "axis_position_error": 0.0032,
    "spindle_speed_deviation": 1.1,
    "power_consumption_delta": 1.3
  },
  "ml_scores": {
    "equipment_anomaly_score": 0.14,
    "equipment_failure_predicted": false,
    "production_scrap_probability": 0.09
  },
  "active_job_id": "JOB-441",
  "active_job": "JOB-441"
}
```

> The client side does not need to send any messages. The socket is read-only (broadcast). If the Simulator is not running, this endpoint will still accept connections but will not emit messages.

---

## Service 2: Sensor Simulator (Port 8765)

Base URL: `http://localhost:8765`

This service generates realistic CNC sensor data for 12 machines (M1–M12) and runs ML predictions internally every 5 seconds. It also exposes control endpoints for testing and demos.

---

### GET /simulate/status

Returns the current live simulation snapshot for all machines.

**Response `200 OK`**
```json
{
  "cycle": 81,
  "demo_mode": true,
  "inject_anomaly_machine": null,
  "machines": [
    {
      "timestamp": "...",
      "machine_id": "M1",
      "readings": { ... },
      "ml_scores": {
        "equipment_anomaly_score": 0.11,
        "equipment_failure_predicted": false,
        "production_scrap_probability": 0.07
      },
      "active_job_id": "JOB-101",
      "active_job": "JOB-101"
    }
    // ... all 12 machines
  ],
  "demo_overrides": {}
}
```

---

### GET /simulate/trigger-anomaly/{machine_id}

Starts a **gradual sensor degradation** on the target machine. Over ~18–20 simulation cycles (~90–100 seconds), the machine's readings ramp toward critical anomaly thresholds.

**Path Param:** `machine_id` — e.g. `M7`

**Response `200 OK`**
```json
{
  "triggered": true,
  "machine_id": "M7",
  "cycles_to_peak": 18
}
```

Sensor targets during anomaly injection:

| Sensor | Normal | Anomaly Target |
|---|---|---|
| `spindle_vibration_rms` | ~2.85 | 8.0 |
| `spindle_temp` | ~55.5°C | 95.0°C |
| `motor_torque_current` | ~105.5A | 160.0A |
| `coolant_flow_rate` | ~20.2 | 8.0 |
| `axis_position_error` | ~0.003 | 0.04 |

---

### POST /demo/trigger-cascade

Injects a full **3-way cascade failure scenario** for demos:
- Equipment anomaly on **M7**
- Scrap risk override on **JOB-441** (`scrap_probability = 0.72`)
- Supply stockout on **SKU-BEARING-7204** (reduces stock to 3 days, sets lead time to 9 days)

No request body needed.

**Response `200 OK`**
```json
{
  "triggered": true,
  "anomaly_machine": "M7",
  "job_id": "JOB-441",
  "sku_id": "SKU-BEARING-7204",
  "demo_overrides": {
    "JOB-441_scrap_probability": 0.72,
    "SKU-BEARING-7204_days_remaining": 3.0,
    "SKU-BEARING-7204_lead_time_days": 9.0
  }
}
```

> ⚠️ This **mutates the SQLite database** (updates inventory qty and supplier lead times). Restart the simulator or reset the DB to undo.

---

### WS /ws

The raw simulator WebSocket. The ML API subscribes to this internally. You should use `ws://localhost:8000/ws/sensor-stream` instead unless you need direct access.

**URL:** `ws://localhost:8765/ws`

Message format is identical to the ML API's `/ws/sensor-stream`.

---

## Agent Behaviour Reference

| Trigger Condition | Agent | Action |
|---|---|---|
| `anomaly_score > 0.85` | Maintenance | Notify supervisor (WhatsApp), then schedule maintenance |
| `anomaly_score > 0.90` or `spindle_temp ≥ 90°C` | Maintenance | Safe-stop the job + supervisor notification |
| `scrap_probability > 0.75` | Production | Halt job + file incident report + notify supervisor |
| `0.55 ≤ scrap_probability ≤ 0.75` | Production | Reassign to healthiest free machine |
| `stockout_probability > 0.75` | Supply Chain | Emergency reorder via best supplier |
| `days_until_stockout < 5` AND `lead_time > days_remaining` | Supply Chain | Critical escalation + emergency reorder |
| Equipment + Production cascade | Orchestrator | Maintenance first (critical), then Production |
| Financial impact > ₹5 lakh or 10PM–6AM | Supervisor | WhatsApp + voice call escalation |

---

## Integration Notes for Java Backend

1. **Feature key names are strict.** The ML models validate against a fixed feature list. Use these exact key names — no abbreviations, no camelCase. They are defined in `aiml/shared.py`.

2. **Use the orchestrator as the single entry point** when processing a full factory cycle. Do not fan-out calls to all three specialist agents in parallel — the orchestrator handles sequencing and cascade detection for you.

3. **Set HTTP timeouts to 20+ seconds** for `/agent/run`. The Groq LLM tool loop can run up to 6 iterations internally.

4. **The Java backend webhook** at `POST /api/escalate` is called by the Supervisor Agent when a critical event occurs. Make sure this endpoint accepts the following body:
   ```json
   {
     "message": "Machine M7 anomaly score 0.91...",
     "channel": "whatsapp",
     "supervisor_phone": "+919876543210",
     "incident_id": "INC-1001",
     "financial_impact_inr": 200000.0
   }
   ```
   It should respond with `{ "escalation_id": "..." }` so the agent can poll for the supervisor's YES/NO reply at `GET /api/supervisor/respond?escalation_id=...`.

5. **WebSocket reconnection:** If the ML API restarts, the WebSocket bridge will re-connect to the Simulator automatically with a 2-second retry delay. Your Java WS client should also implement reconnect logic.

6. **Groq rate limits:** The `llama-3.3-70b-versatile` model has a ~12K tokens-per-minute limit on the free tier. During a cascade scenario, the orchestrator + three specialist agents together can spike to 13K+ tokens. Consider reducing `max_iterations` in `aiml/agent_runtime.py` from 6 to 2–3 for production environments, or upgrading the Groq plan.

---

## Verified Test Results

All endpoints verified live against the running services:

```
Endpoint                                 | Status  | Notes
-----------------------------------------|---------|-----------------------------
GET  /fleet/status                       | 200 OK  |
POST /predict/equipment                  | 200 OK  | All 8 feature keys required
POST /predict/production                 | 200 OK  | All 8 feature keys required
POST /predict/supplychain                | 200 OK  | All 8 feature keys required
POST /agent/run  (maintenance)           | 200 OK  |
POST /agent/run  (production)            | 200 OK  |
POST /agent/run  (supplychain)           | 200 OK  |
POST /agent/run  (orchestrator)          | 200 OK  |
GET  /simulate/status                    | 200 OK  | Simulator on port 8765
GET  /simulate/trigger-anomaly/M7        | 200 OK  | Simulator on port 8765
POST /demo/trigger-cascade               | 200 OK  | Simulator on port 8765
WS   ws://localhost:8000/ws/sensor-stream| PASS    | Message received
```