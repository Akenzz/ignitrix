# BharatAuto ColdGuard — Ignitrix

Smart-manufacturing operations dashboard for a 12-machine CNC plant. The system observes live sensor telemetry, runs three ML risk models (equipment / production / supply chain), reasons over the results with five LLM-powered agents, and escalates critical incidents to the plant supervisor over a Twilio voice call — all surfaced through a Next.js operations console.

This repository contains four cooperating services and a one-shot launcher.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Repository Layout](#repository-layout)
3. [Quick Start](#quick-start)
4. [Services & Ports](#services--ports)
5. [End-to-End Data Flow](#end-to-end-data-flow)
6. [Frontend Demo Behavior](#frontend-demo-behavior)
7. [Agents](#agents)
8. [Twilio Voice Escalation](#twilio-voice-escalation)
9. [Configuration Reference](#configuration-reference)
10. [Useful Endpoints](#useful-endpoints)
11. [Demo Reset](#demo-reset)
12. [Troubleshooting](#troubleshooting)

---

## Architecture

```
                      ┌──────────────────────────────────────────────┐
                      │   Next.js Frontend (port 3000)               │
                      │   app/page.tsx · Zustand store · Tailwind    │
                      └───────────────┬──────────────────────────────┘
                                      │ HTTP /api/*  +  WS /ws
                                      ▼
                      ┌──────────────────────────────────────────────┐
                      │   Java Spring Boot Backend (port 8080)       │
                      │   Controllers · WebSocketRelayService ·      │
                      │   PythonProxyService · TwilioService         │
                      └────────┬─────────────────────────┬───────────┘
                               │ proxy                   │ Twilio REST
                               ▼                         ▼
        ┌──────────────────────────────┐         ┌─────────────────┐
        │  Python ML API (port 8000)   │         │     Twilio      │
        │  /predict/* · /agent/run ·   │         │  Voice + TwiML  │
        │  /fleet/status · WS bridge   │         └─────────────────┘
        └────────┬─────────────────────┘
                 │ subscribe
                 ▼
        ┌──────────────────────────────┐
        │  Sensor Simulator (port 8765)│
        │  Generates live readings for │
        │  M1–M12, runs ML scoring,    │
        │  broadcasts on WS /ws        │
        └──────────────────────────────┘
```

- **Frontend** owns visual state, polls the backend, listens to a WebSocket relay, and triggers a demo escalation 10 seconds after page load.
- **Java Backend** is the API gateway: it proxies requests to the Python services, persists state in PostgreSQL, relays WS frames to browser clients, and places Twilio calls.
- **Python ML API** runs three scikit-learn models, hosts the LangChain-style agent runtime backed by Groq (`llama-3.3-70b-versatile`), and bridges the simulator stream.
- **Sensor Simulator** runs a baseline + noise model for 12 machines on a 5 s tick, with anomaly-injection endpoints for live demos.

---

## Repository Layout

```
ignitrix/
├── start_demo.py               One-shot launcher for all four services
├── aiml/                       Python ML + agents + simulator
│   ├── api/ml_service.py       FastAPI on :8000
│   ├── simulator/              FastAPI on :8765
│   ├── agents/                 5 LLM agents (maintenance, production, …)
│   ├── models/                 scikit-learn training scripts
│   ├── database/init_db.py     SQLite seed (12 machines, jobs, SKUs, …)
│   ├── mcp/mcp_server.py       MCP tool server
│   └── README.md               Detailed ML/agent API reference
├── ignitrix-master/            Java Spring Boot 4 backend
│   ├── src/main/java/.../
│   │   ├── controller/         Agent, Escalation, Fleet, Incident, Inventory, System
│   │   ├── service/            Database, PythonProxy, Twilio, WebSocketRelay
│   │   ├── websocket/          FrontendWebSocketHandler
│   │   └── model/repository/   JPA entities & repositories
│   ├── src/main/resources/
│   │   ├── application.properties
│   │   ├── schema.sql · data.sql
│   └── README.md               Detailed backend API reference
├── frontend/                   Next.js 16 + React 19 dashboard
│   ├── app/page.tsx            Top-level dashboard composition
│   ├── components/             machine, agents, escalation, inventory, layout
│   ├── store/useStore.ts       Zustand store + actions
│   ├── lib/                    api/, websocket.ts, machineMockData.ts, demoSeeds.ts
│   ├── hooks/                  useWebSocket, useLiveDrift, useNow
│   └── types/                  Shared TS types
└── DESIGN_SYSTEM.md            Color tokens, typography, spacing
```

---

## Quick Start

The fastest way to bring the whole stack up:

```bash
python start_demo.py
```

The launcher starts the simulator, ML API, Spring Boot backend, and Next.js dev server in that order, waits ~60 s, then opens `http://localhost:3000`.

### Manual start (four terminals)

```bash
# 1. Sensor Simulator
python aiml/simulator/sensor_simulator.py                              # :8765

# 2. ML API
uvicorn aiml.api.ml_service:APP --host 0.0.0.0 --port 8000             # :8000

# 3. Spring Boot Backend
cd ignitrix-master && ./mvnw spring-boot:run                           # :8080

# 4. Frontend
cd frontend && npm install && npm run dev                              # :3000
```

### Prerequisites

| Tool | Version |
|---|---|
| Java | 21 |
| Maven | 3.9+ (the wrapper `./mvnw` is included) |
| Python | 3.10+ |
| Node | 20+ |
| PostgreSQL | running and reachable from the backend |
| ngrok (optional) | for Twilio webhooks during local demos |

A Python virtualenv at `aiml/venv/` is auto-detected by `start_demo.py`. Install Python deps with `pip install -r aiml/requirements.txt`.

---

## Services & Ports

| Service | Port | Entry point | Purpose |
|---|---|---|---|
| Frontend | `3000` | `frontend/app/page.tsx` | Operations console |
| Java backend | `8080` | `IgnitrixBackendApplication` | API gateway, WS relay, Twilio |
| Python ML API | `8000` | `aiml/api/ml_service.py` | Predictions + agents + WS bridge |
| Sensor simulator | `8765` | `aiml/simulator/sensor_simulator.py` | Live telemetry generator |
| MCP tool server | `8001` | `aiml/mcp/mcp_server.py` | Internal tool execution |

WebSocket endpoints:

- `ws://localhost:8080/ws` — frontend-facing relay (SENSOR_UPDATE, AGENT_ACTION, ESCALATION_PLACED, SUPERVISOR_RESPONSE, INCIDENT_RESOLVED, DEMO_RESET)
- `ws://localhost:8000/ws/sensor-stream` — bridged simulator feed
- `ws://localhost:8765/ws` — raw simulator feed

---

## End-to-End Data Flow

1. Simulator runs a 5 s tick. For each of the 12 machines it produces a sensor reading, calls `predict_equipment` and `predict_production` internally, persists health to SQLite, and broadcasts the frame on `ws://localhost:8765/ws`.
2. ML API subscribes to that socket and re-broadcasts at `ws://localhost:8000/ws/sensor-stream`.
3. Java backend's `WebSocketRelayService` consumes the bridged feed (when `python.sensor.stream.enabled=true`) and pushes the frames to all connected browser clients on `ws://localhost:8080/ws`.
4. Frontend's `lib/websocket.ts` parses each frame, calls `useStore.updateSensorReading(machineId, …)`, and the `MachineCard` re-renders.
5. When a model crosses a risk threshold, an agent (or the orchestrator) is invoked via `POST /api/agent/run`, the result is stored as an `AgentLog`, and an `AGENT_ACTION` event is broadcast.
6. If the supervisor agent decides escalation is needed (or the frontend's 10 s demo timer fires), `POST /api/escalate` runs through the backend's `TwilioService` and a real call is placed.

---

## Frontend Demo Behavior

The dashboard is intentionally robust for demos — it stays populated even when individual services are offline.

| Panel | Real source | Demo fallback |
|---|---|---|
| Machine grid (12 cards) | `GET /api/fleet` + WS `SENSOR_UPDATE` | `lib/demoSeeds.ts` 12-machine fleet + `lib/machineMockData.ts` per-machine seed values |
| Live values per card | WS `SENSOR_UPDATE` | `hooks/useLiveDrift.ts` synthesizes per-machine readings every 2.5 s with a clamped random walk; values re-randomize on every refresh |
| KPI: Avg Health | live `sensorReadings` map | drift-driven |
| Agent Activity panel | WS `AGENT_ACTION` | 5 hardcoded entries (one per agent type) seeded on mount |
| Open Incidents table | `GET /api/incidents/open` | 3 hardcoded incidents (INC-1040/41/42) |
| Danger Zone Inventory | `GET /api/inventory` | 4 hardcoded danger SKUs |
| Service health dots | `GET /api/health` | All-OK if endpoint missing |
| Escalation banner | WS `ESCALATION_PLACED` | Auto-fires 10 s after page load via `POST /api/escalate`; if backend is offline the banner is still rendered locally |
| LIVE / RECONNECTING pill | `wsConnected` flag | Drift loop sets `wsConnected=true` so the pill stays LIVE |

Important behaviors:

- **Real data overrides drift.** `useLiveDrift` skips any machine whose last reading is fresher than 8 seconds.
- **Per-refresh variation.** `initialDriftHealth` adds ±6 % jitter on top of the static seed at first tick, so every reload looks different.
- **No flat 0.575 collapse.** `MachineCard` treats the simulator's flat `~0.575` health value as missing and falls back to the seeded value, so cards never converge to the same number.
- **Diagnostic logs.** `lib/api/machineApi.ts` and `lib/websocket.ts` log `[Fleet]` and `[WS SENSOR_UPDATE]` so you can confirm distinct machine-level data in the browser console.

---

## Agents

All five agents live in `aiml/agents/` and are dispatched through `POST /api/agent/run` (frontend) → `POST /agent/run` (ML API).

| Agent | Trigger | Action |
|---|---|---|
| `maintenance` | `equipment_anomaly_score > 0.85` | Notify supervisor, schedule maintenance, halt job if temp ≥ 90 °C |
| `production` | `scrap_probability > 0.55` | Reassign to healthier machine, or halt + file incident if > 0.75 |
| `supplychain` | `stockout_probability > 0.75` | Emergency reorder via best supplier, escalate if lead-time exceeds days remaining |
| `orchestrator` | Cascade across equipment + production for the same machine/job | Sequences specialist agents, prioritizes maintenance |
| `supervisor` | Financial impact > ₹5,00,000 or 10 PM–6 AM window | WhatsApp + voice call escalation |

LLM: Groq `llama-3.3-70b-versatile`. If the API key is missing or rate-limited, every agent has a deterministic fallback path. Each agent call can take 5–15 s due to multi-step tool loops — the Java backend's HTTP timeouts are tuned accordingly.

See [aiml/README.md](aiml/README.md) for full request/response schemas, decision thresholds, and sample reasoning traces.

---

## Twilio Voice Escalation

The frontend triggers an escalation 10 seconds after page load (see `app/page.tsx`'s `DEMO_ESCALATION` constant). The flow:

```
Frontend timeout (10 s)
  └─ POST /api/escalate { message, channel: "voice", supervisor_phone, incident_id, financial_impact_inr }
       └─ EscalationController.escalate()
            ├─ DatabaseService.saveEscalation(...)
            ├─ TwilioService.makeVoiceCall(escalationId, message, toNumber)
            │     └─ Twilio dials supervisor_phone
            │     └─ Twilio fetches ${APP_PUBLIC_URL}/api/twiml/{id}
            │            └─ TwiML: "Press 1 approve, 2 reject, 3 conference"
            └─ FrontendWebSocketHandler.broadcast(ESCALATION_PLACED)

Supervisor presses key on phone
  └─ Twilio POSTs /api/supervisor/respond?escalation_id={id} (form-encoded Digits=1|2|3)
       └─ DatabaseService.updateEscalationResponse(...)
       └─ broadcast(SUPERVISOR_RESPONSE)
       └─ Frontend banner flips to "approved" / "rejected" / opens conference
```

Configured in `ignitrix-master/src/main/resources/application.properties`:

```
twilio.account.sid=...
twilio.auth.token=...
twilio.from.number=...        # must be a Twilio-owned number
twilio.supervisor.number=...  # destination (must differ from from.number)
app.public.url=${APP_PUBLIC_URL}
```

For the call to actually connect, `APP_PUBLIC_URL` must be a public HTTPS URL (typically ngrok) so Twilio can fetch the TwiML document. If the call fails or Twilio creds are missing, the frontend still renders the escalation banner with `callPlaced: false`.

The frontend changes the destination number by editing `DEMO_SUPERVISOR_PHONE` in `frontend/app/page.tsx`. Twilio rejects calls where the to-number equals the from-number, so make sure they differ.

---

## Configuration Reference

### Frontend (`frontend/.env.local` — optional)

| Variable | Default | Purpose |
|---|---|---|
| `BHARATAUTO_BACKEND_ORIGIN` | `http://localhost:8080` | Origin for `/api/*` rewrites in `next.config.ts` |
| `NEXT_PUBLIC_SENSOR_WS_URL` | `ws://localhost:8000/ws/sensor-stream` | WebSocket source for live readings |

### Backend (`ignitrix-master/src/main/resources/application.properties`)

| Key | Notes |
|---|---|
| `spring.datasource.{url,username,password}` | PostgreSQL connection |
| `python.ml.url` | ML API origin (default `http://localhost:8000`) |
| `python.mcp.url` | MCP server origin (default `http://localhost:8001`) |
| `python.simulator.ws` | Raw simulator WS |
| `python.sensor.stream.ws` | Bridged simulator WS the backend consumes |
| `python.sensor.stream.enabled` | Set to `true` to relay sensor data to browsers |
| `twilio.*` | Twilio credentials and numbers |
| `app.public.url` | Public HTTPS URL for Twilio webhooks |

### ML services (`aiml/.env`)

| Key | Default |
|---|---|
| `GROQ_API_KEY` | Required for live LLM agents |
| `JAVA_BACKEND_URL` | `http://localhost:8080` |
| `DB_PATH` | `./database/bharat_auto.db` |
| `DEMO_MODE` | `true` shortens cascade ramp from 20 to 18 cycles |

---

## Useful Endpoints

### System

- `GET  /api/health` — Java + Python + simulator status dots
- `POST /api/demo/reset` — resets fleet, clears incidents

### Fleet

- `GET  /api/fleet` — 12-machine summary
- `GET  /api/machine/{id}` — single machine detail

### Inventory

- `GET  /api/inventory`
- `POST /api/inventory/reorder`

### Incidents

- `GET  /api/incidents` (optional filters)
- `GET  /api/incidents/open`
- `POST /api/incidents/{id}/resolve`

### Agent

- `POST /api/agent/run` — `{ agent_type, params }`

### Escalation

- `POST /api/escalate`
- `POST /api/supervisor/respond` (Twilio webhook)
- `GET  /api/escalation/{id}/status`
- `GET  /api/twiml/{escalationId}`

### Simulator (direct)

- `GET  /simulate/status` (port 8765)
- `GET  /simulate/trigger-anomaly/{machineId}`
- `POST /demo/trigger-cascade` — cascades equipment + production + supply chain for M7 / JOB-441 / SKU-BEARING-7204

Swagger UI for the backend: `http://localhost:8080/swagger-ui/index.html`.

---

## Demo Reset

To run the demo back-to-back without restarting services:

1. Click **Demo Reset** in the dashboard header (calls `POST /api/demo/reset`).
2. The backend resets machine health, resolves open incidents, and broadcasts `DEMO_RESET`.
3. The frontend clears agent logs and the escalation banner, then reloads fleet/inventory/incidents.

To replay the full cascade scenario:

```bash
curl -X POST http://localhost:8765/demo/trigger-cascade
```

This injects the M7 anomaly, sets `JOB-441` scrap probability to 0.72, and crashes `SKU-BEARING-7204` to 3 days remaining with a 9-day lead time.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Cards all show identical health/anomaly | Backend simulator returning flat ML scores for every baseline machine | The frontend already detects this and falls back to seeds + drift; check the browser console for `[Fleet]` and `[WS SENSOR_UPDATE]` logs |
| Header pill stuck on RECONNECTING | Java backend not running or WS path wrong | Verify `ws://localhost:8080/ws` is reachable; the drift loop normally sets it LIVE |
| Twilio call never rings | Missing `APP_PUBLIC_URL` or `from`/`to` numbers identical | Set ngrok URL; ensure `twilio.from.number` is a Twilio-owned number distinct from `supervisor_phone` |
| Agent calls time out | Groq rate limit on free tier | Lower `max_iterations` in `aiml/agent_runtime.py`, or upgrade plan |
| `npm run dev` shows TS errors | Cached `tsbuildinfo` | Delete `frontend/tsconfig.tsbuildinfo` and `frontend/.next/` |
| Spring Boot fails to start | PostgreSQL not running or wrong creds | Check `spring.datasource.*` |
| Simulator returns 12 identical readings | Same baseline noise input feeding the model | Trigger an anomaly with `/simulate/trigger-anomaly/{id}` to spread the values |

---

## Component-level docs

- Backend API contract and Twilio details: [`ignitrix-master/README.md`](ignitrix-master/README.md)
- ML API, agents, and simulator endpoints: [`aiml/README.md`](aiml/README.md)
- Visual design tokens: [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md)
