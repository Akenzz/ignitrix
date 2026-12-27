# BharatAuto ColdGuard — Ignitrix

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?logo=react)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0.6-6DB33F?logo=springboot)
![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-Reflexion-1C3C3C)
![ChromaDB](https://img.shields.io/badge/ChromaDB-Vector%20RAG-FF6F00)
![Twilio](https://img.shields.io/badge/Twilio-Voice%20API-F22F46?logo=twilio)

**BharatAuto ColdGuard (Ignitrix)** is an end-to-end, AI-powered smart manufacturing operations platform built for a 12-machine CNC plant (`M1`–`M12`). It ingests live 8-channel machine telemetry over WebSockets, scores equipment, production, and supply-chain risk using dedicated machine learning pipelines, orchestrates five autonomous LLM-powered agents with persistent RAG memory and LangGraph reflexion, and escalates critical incidents to plant supervisors via interactive Twilio voice calls — all unified in a real-time Next.js operations console.

---

## Table of Contents

1. [Problem & Solution](#problem--solution)
2. [Key Capabilities](#key-capabilities)
3. [System Architecture](#system-architecture)
4. [Autonomous Incident-to-Escalation Workflow](#autonomous-incident-to-escalation-workflow)
5. [Tech Stack](#tech-stack)
6. [Machine Learning Pipelines](#machine-learning-pipelines)
7. [Multi-Agent System, MCP Tools & Memory](#multi-agent-system-mcp-tools--memory)
8. [Database & Persistence Model](#database--persistence-model)
9. [Operations Console](#operations-console)
10. [Repository Layout](#repository-layout)
11. [Prerequisites & Quick Start](#prerequisites--quick-start)
12. [Services & Ports](#services--ports)
13. [Configuration Reference](#configuration-reference)
14. [API & WebSocket Reference](#api--websocket-reference)
15. [Component Documentation](#component-documentation)

---

## Problem & Solution

Modern CNC manufacturing lines suffer from cascading failures: spindle bearing degradation leads to thermal drift, which triggers batch scrap, which in turn depletes critical spare-part inventory before replacement stock can arrive.

**Ignitrix** solves this with a closed-loop **Sense → Predict → Reason → Act → Learn** architecture:
- **Sense**: Streams 8-channel CNC telemetry every 5 seconds across all 12 machines.
- **Predict**: Evaluates equipment anomaly/failure risk, batch scrap probability, and SKU stockout timelines in real time.
- **Reason**: Dispatches specialist and orchestrator LLM agents (`llama-3.3-70b-versatile` via Groq) enriched with historical incident RAG context.
- **Act**: Executes operational actions via FastMCP tools (scheduling maintenance, halting or reassigning jobs, issuing purchase orders, generating PDF incident reports) and places interactive Twilio voice calls to supervisors.
- **Learn**: Evaluates resolved incidents with a LangGraph reflexion workflow and indexes lessons into ChromaDB.

---

## Key Capabilities

- **Real-Time 12-Machine Telemetry**: Streams 8 CNC sensor channels (`spindle_vibration_rms`, `motor_torque_current`, `spindle_temp`, `cutting_force_variance`, `coolant_flow_rate`, `axis_position_error`, `spindle_speed_deviation`, `power_consumption_delta`) over WebSockets.
- **Three Specialized ML Risk Pipelines**: Combines `IsolationForest`, `RandomForestClassifier`, `XGBClassifier`, and `LinearRegression` for continuous anomaly, scrap, and stockout forecasting.
- **Autonomous Multi-Agent Orchestration**: Five specialized agents (`maintenance`, `production`, `supplychain`, `orchestrator`, `supervisor`) coordinate cross-domain responses without manual intervention.
- **Standardized MCP Tool Execution**: Agents interact with plant operations through a dedicated **FastMCP** server exposing 9 typed operational tools.
- **Persistent RAG Memory & LangGraph Reflexion**: Resolved incidents are evaluated for intervention timing (`too early`, `late`, `correct`) and stored in **ChromaDB** (`all-MiniLM-L6-v2` embeddings) for future retrieval.
- **Interactive Twilio Voice Escalation**: High-impact incidents place real voice calls with DTMF keypad handling (`1` Approve, `2` Reject, `3` Conference) that stream live updates back to the dashboard.
- **Automated Incident Reporting**: Generates structured JSON and formatted **ReportLab PDF** incident reports with full agent reasoning traces.

---

## System Architecture

```mermaid
flowchart TB
    UI["Next.js 16 Operations Console (:3000)\nReact 19 · Zustand · Tailwind v4 · Recharts"]

    GW["Java Spring Boot 4 Gateway (:8080)\nREST Controllers · WebSocketRelayService · TwilioService · JPA"]

    PG[("PostgreSQL\n11 Plant Tables")]
    TW["Twilio Voice API\nTwiML & DTMF Webhooks"]

    ML["Python ML & Agent API (:8000)\nFastAPI · scikit-learn · XGBoost · Groq Agents"]
    MCP["FastMCP Tool Server (:8001)\n9 Operational Tools · ReportLab PDFs"]
    RAG[("ChromaDB + LangGraph\nRAG Memory & Reflexion")]
    SQL[("SQLite Store\nOperational State")]

    SIM["Sensor Telemetry Service (:8765)\n12-Machine CNC Stream (5s tick)"]

    UI <-->|"HTTP /api/* & WS /ws"| GW
    GW <-->|"Spring Data JPA"| PG
    GW <-->|"REST & TwiML Callbacks"| TW
    GW -->|"HTTP Proxy (/predict/*, /agent/run)"| ML
    SIM -->|"WS /ws"| ML
    ML -->|"WS /ws/sensor-stream"| GW
    ML <-->|"MCP Tool Calls"| MCP
    ML <-->|"Retrieve & Learn"| RAG
    MCP <-->|"Read / Write"| SQL
```

### Service Responsibilities

| Service | Role |
|---|---|
| **Operations Console (`frontend/`)** | Real-time plant dashboard managing fleet status, KPIs, streaming agent logs, incident resolution, inventory reorders, and live escalation banners. |
| **Spring Boot Gateway (`ignitrix-master/`)** | Central API gateway, PostgreSQL persistence layer, WebSocket frame relay (`ws://localhost:8080/ws`), and Twilio voice escalation & webhook handler. |
| **Python ML & Agent API (`aiml/`)** | FastAPI inference server running the 3 ML pipelines, 5 Groq-powered agents, LangGraph reflexion evaluator, ChromaDB RAG memory, and WebSocket stream bridge. |
| **FastMCP Tool Server (`aiml/mcp/`)** | Isolated MCP server exposing 9 plant-control tools (maintenance scheduling, job halting/reassignment, supplier ETA lookup, PO creation, notifications, PDF reporting). |
| **Sensor Telemetry Service (`aiml/simulator/`)** | Generates 5-second 8-channel CNC telemetry cycles for `M1`–`M12`, runs live ML scoring, and supports anomaly and cascade scenario triggers. |

---

## Autonomous Incident-to-Escalation Workflow

```mermaid
sequenceDiagram
    participant SIM as Telemetry (:8765)
    participant ML as ML & Agents (:8000)
    participant MCP as FastMCP (:8001)
    participant GW as Spring Boot (:8080)
    participant TW as Twilio Voice
    participant UI as Next.js Console (:3000)

    SIM->>ML: Stream 8-channel sensor frame (M7)
    ML->>GW: Relay SENSOR_UPDATE via WebSocket
    GW->>UI: Push live telemetry & anomaly score
    UI->>GW: POST /api/agent/run (orchestrator)
    GW->>ML: Forward agent request
    ML->>MCP: Execute tools (get_machine_status, schedule_maintenance, halt_production_job)
    ML-->>GW: Return reasoning trace & actions taken
    GW->>UI: Broadcast AGENT_ACTION
    GW->>TW: POST /api/escalate -> Place voice call to supervisor
    GW->>UI: Broadcast ESCALATION_PLACED
    TW->>GW: POST /api/supervisor/respond (Digits=1 Approved)
    GW->>UI: Broadcast SUPERVISOR_RESPONSE
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 16, React 19, TypeScript 5, Tailwind CSS v4, Zustand 5, Recharts 3, Radix UI / shadcn, Lucide Icons, Axios |
| **Backend Gateway** | Java 21, Spring Boot 4.0.6, Spring Web, Spring WebSocket, Spring Data JPA, PostgreSQL, Lombok, Jackson, Twilio Java SDK 11, Springdoc OpenAPI UI |
| **ML & AI** | Python 3.10+, FastAPI, Uvicorn, scikit-learn, XGBoost, pandas, NumPy, joblib, Groq (`llama-3.3-70b-versatile`), LangChain, LangGraph, ChromaDB, SentenceTransformers (`all-MiniLM-L6-v2`), FastMCP, ReportLab |
| **Persistence** | PostgreSQL (primary relational store), SQLite (MCP operational store), ChromaDB (vector incident memory) |

---

## Machine Learning Pipelines

All models are trained via scripts in `aiml/models/` and served by `aiml/api/ml_service.py`:

| Pipeline | Algorithms | Inputs & Outputs |
|---|---|---|
| **Equipment Health** (`train_equipment_model.py`) | `IsolationForest` + `RandomForestClassifier` | Ingests 8 CNC sensor features; outputs `anomaly_score`, `failure_predicted`, and normalized machine health score |
| **Production Quality** (`train_production_model.py`) | `XGBClassifier` (XGBoost) | Evaluates machine telemetry and job parameters to predict `scrap_probability` and batch failure risk |
| **Supply Chain Risk** (`train_supplychain_model.py`) | `RandomForestClassifier` + `LinearRegression` | Evaluates stock days remaining, supplier lead-time trends, open PO coverage, contention, and logistics risk to output `stockout_probability` and `days_until_stockout` |

### 8-Channel CNC Telemetry Features

`spindle_vibration_rms` · `motor_torque_current` · `spindle_temp` · `cutting_force_variance` · `coolant_flow_rate` · `axis_position_error` · `spindle_speed_deviation` · `power_consumption_delta`

---

## Multi-Agent System, MCP Tools & Memory

### Autonomous Agents (`aiml/agents/`)

Powered by Groq (`llama-3.3-70b-versatile`) with a deterministic execution path as backup:

| Agent | Trigger Condition | Autonomous Actions |
|---|---|---|
| **Maintenance** | `equipment_anomaly_score > 0.85` or `spindle_temp ≥ 90 °C` | Notifies supervisor, schedules maintenance, and safely halts the active job at critical temperatures |
| **Production** | `scrap_probability > 0.55` | Reassigns job to the healthiest available machine (`0.55–0.75`), or halts the job and files an incident report (`> 0.75`) |
| **Supply Chain** | `stockout_probability > 0.75` or `lead_time > days_remaining` | Evaluates supplier ETAs, triggers emergency purchase orders, and escalates critical stockouts |
| **Orchestrator** | Multi-domain cascade across equipment, production & supply | Sequences specialist agents in priority order (Maintenance → Production → Supply Chain) |
| **Supervisor** | Financial impact > ₹5,00,000 or off-shift window (10 PM–6 AM) | Coordinates WhatsApp and Twilio voice call escalations |

### FastMCP Operational Tools (`aiml/mcp/mcp_server.py`)

Agents execute real plant operations through 9 MCP tools:
- `get_machine_status` · `schedule_maintenance` · `halt_production_job` · `reassign_job`
- `get_inventory_level` · `get_supplier_eta` · `trigger_reorder`
- `notify_supervisor` · `file_incident_report` *(generates JSON & ReportLab PDF reports)*

### Persistent Memory & Reflexion (`aiml/memory/`)
- **Vector RAG (`memory_rag.py`)**: Embeds and retrieves historical incident resolutions using **ChromaDB** and `all-MiniLM-L6-v2`.
- **Reflexion Evaluator (`reflexion_graph.py`)**: Uses **LangGraph** to evaluate resolved incidents (sensor history, action taken, outcome) and store structured lessons (`too early`, `late`, `correct`) for future agent decisions.

---

## Database & Persistence Model

The PostgreSQL schema (`ignitrix-master/src/main/resources/schema.sql`) models the complete plant domain across 11 tables:
- **Core Operations**: `machines`, `jobs`, `maintenance_schedule`, `incidents`
- **Supply Chain**: `inventory`, `suppliers`, `supplier_skus`, `supplier_performance`, `purchase_orders`
- **AI & Escalation Audit**: `agent_logs`, `escalations`

---

## Operations Console

The Next.js 16 dashboard (`frontend/app/page.tsx`) provides:
- **Fleet Health Grid (`MachineGrid` / `MachineCard`)**: 12 color-coded machine cards (`GREEN` healthy, `YELLOW` degraded, `RED` critical) showing live sensor readings, active job badges, anomaly scores, and health percentages.
- **Plant KPIs & Service Health**: Live average fleet health, active alerts, open incident counts, and service health indicators (Java, Python ML, Telemetry).
- **Agent Activity Feed (`AgentLogPanel` / `AgentLogItem`)**: Real-time stream of agent reasoning traces, MCP tool calls, and actions taken.
- **Open Incidents & Resolution**: Interactive incident table with one-click resolution that triggers the LangGraph reflexion loop.
- **Danger Zone Inventory (`InventoryTable`)**: Tracks critical SKUs with days-remaining vs. supplier lead-time indicators and one-click purchase order creation.
- **Escalation Banner (`EscalationBanner`)**: Live status banner tracking supervisor voice-call approvals, rejections, or conference handoffs.

See [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) for color tokens, typography, and layout specifications.

---

## Repository Layout

```
ignitrix/
├── start_demo.py                   Unified launcher for all services
├── DESIGN_SYSTEM.md                Color tokens, typography, and layout specs
├── aiml/                           Python ML, agents, memory & telemetry
│   ├── api/ml_service.py           FastAPI ML & agent gateway (:8000)
│   ├── agents/                     5 autonomous agents (maintenance, production, supplychain, orchestrator, supervisor)
│   ├── models/                     Training scripts for equipment, production & supply-chain models
│   ├── memory/                     ChromaDB RAG memory & LangGraph reflexion evaluator
│   ├── mcp/mcp_server.py           FastMCP tool server (:8001)
│   ├── database/init_db.py         Operational SQLite schema & seed data
│   ├── simulator/                  Live CNC telemetry service (:8765)
│   ├── reports/                    Generated JSON & PDF incident reports
│   └── README.md                   ML & agent API reference
├── ignitrix-master/                Java Spring Boot 4 backend (:8080)
│   ├── src/main/java/com/shrihari/ignitrix_backend/
│   │   ├── controller/             Agent, Escalation, Fleet, Incident, Inventory, System controllers
│   │   ├── service/                DatabaseService, PythonProxyService, TwilioService, WebSocketRelayService
│   │   ├── websocket/              FrontendWebSocketHandler & SimulatorWebSocketClient
│   │   ├── model/ & repository/    JPA entities & Spring Data repositories
│   │   └── config/                 WebSocket & HTTP client configuration
│   ├── src/main/resources/
│   │   ├── application.properties  Service, PostgreSQL, and Twilio configuration
│   │   ├── schema.sql & data.sql   PostgreSQL schema and initial plant data
│   └── README.md                   Backend API reference
└── frontend/                       Next.js 16 + React 19 operations console (:3000)
    ├── app/page.tsx                Top-level dashboard composition
    ├── components/                 machine, agents, escalation, inventory, layout, ui
    ├── store/useStore.ts           Zustand state management
    ├── lib/                        API clients & WebSocket client
    ├── hooks/                      useWebSocket, useNow
    └── types/                      Shared TypeScript interfaces
```

---

## Prerequisites & Quick Start

### Prerequisites

| Tool | Requirement |
|---|---|
| **Java** | JDK 21 |
| **Maven** | 3.9+ (wrapper `./mvnw` included) |
| **Python** | 3.10+ |
| **Node.js** | 20+ |
| **PostgreSQL** | Running instance reachable by the Spring Boot backend |
| **ngrok** *(optional)* | Public HTTPS tunnel for Twilio voice webhook callbacks |

### One-Command Launch

Install dependencies first:

```bash
pip install -r aiml/requirements.txt
cd frontend && npm install && cd ..
```

Start the entire stack with the unified launcher:

```bash
python start_demo.py
```

This launches the Sensor Telemetry Service, Python ML API, Spring Boot Backend, and Next.js Frontend in sequence, checks service health, and opens `http://localhost:3000`.

### Manual Startup (Individual Terminals)

```bash
# 1. Sensor Telemetry Service (:8765)
python aiml/simulator/sensor_simulator.py

# 2. Python ML & Agent API (:8000)
uvicorn aiml.api.ml_service:APP --host 0.0.0.0 --port 8000

# 3. MCP Tool Server (:8001)
python aiml/mcp/mcp_server.py

# 4. Java Spring Boot Backend (:8080)
cd ignitrix-master && ./mvnw spring-boot:run

# 5. Next.js Operations Console (:3000)
cd frontend && npm run dev
```

---

## Services & Ports

| Service | Port | Entry Point | Role |
|---|---|---|---|
| **Operations Console** | `3000` | `frontend/app/page.tsx` | Real-time plant dashboard |
| **Spring Boot Gateway** | `8080` | `IgnitrixBackendApplication` | REST API gateway, PostgreSQL persistence, WS relay, Twilio |
| **Python ML & Agent API** | `8000` | `aiml/api/ml_service.py` | ML inference, LLM agents, WS stream bridge |
| **MCP Tool Server** | `8001` | `aiml/mcp/mcp_server.py` | Agent tool execution (inventory, jobs, maintenance, reports) |
| **Sensor Telemetry Service** | `8765` | `aiml/simulator/sensor_simulator.py` | 12-machine CNC telemetry stream & scenario triggers |

---

## Configuration Reference

### Frontend (`frontend/.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `BHARATAUTO_BACKEND_ORIGIN` | `http://localhost:8080` | Target origin for `/api/*` rewrites in `next.config.ts` |
| `NEXT_PUBLIC_SENSOR_WS_URL` | `ws://localhost:8000/ws/sensor-stream` | WebSocket URL for live telemetry |

### Java Backend (`ignitrix-master/src/main/resources/application.properties`)

| Key | Purpose |
|---|---|
| `spring.datasource.url` / `username` / `password` | PostgreSQL connection settings |
| `python.ml.url` | Python ML API origin (default `http://localhost:8000`) |
| `python.mcp.url` | MCP tool server origin (default `http://localhost:8001`) |
| `python.simulator.ws` | Raw telemetry WebSocket (`ws://localhost:8765/ws`) |
| `python.sensor.stream.ws` | Bridged telemetry WebSocket (`ws://localhost:8000/ws/sensor-stream`) |
| `python.sensor.stream.enabled` | Enables WebSocket relay from Python ML to frontend clients |
| `twilio.account.sid` / `auth.token` / `from.number` / `supervisor.number` | Twilio voice credentials and phone numbers |
| `app.public.url` | Public HTTPS base URL for Twilio TwiML and webhook callbacks |

### Python ML & Agents (`aiml/.env`)

| Key | Purpose |
|---|---|
| `GROQ_API_KEY` | API key for Groq `llama-3.3-70b-versatile` agent reasoning |
| `JAVA_BACKEND_URL` | Spring Boot gateway URL (default `http://localhost:8080`) |
| `DB_PATH` | Path to SQLite operational DB (default `./database/bharat_auto.db`) |

---

## API & WebSocket Reference

### Java Gateway (`http://localhost:8080`)
Interactive Swagger UI is available at `http://localhost:8080/swagger-ui/index.html`.

| Category | Endpoint | Description |
|---|---|---|
| **System** | `GET /api/health` | Health status of Java, Python ML, and Telemetry services |
| | `POST /api/demo/reset` | Resets fleet health scores and clears open incidents |
| **Fleet** | `GET /api/fleet` | Summary of all 12 CNC machines |
| | `GET /api/machine/{id}` | Detailed telemetry and status for a single machine |
| **Inventory** | `GET /api/inventory` | Inventory levels with danger-zone calculation |
| | `POST /api/inventory/reorder` | Places a purchase order via MCP and persists it |
| **Incidents** | `GET /api/incidents` | List all incidents (supports filtering) |
| | `GET /api/incidents/open` | List currently open incidents |
| | `POST /api/incidents/{id}/resolve` | Marks an incident resolved and triggers reflexion |
| **Agents** | `POST /api/agent/run` | Executes `{ agent_type, params }` and persists the `AgentLog` |
| **Escalation** | `POST /api/escalate` | Places a Twilio voice call and broadcasts `ESCALATION_PLACED` |
| | `POST /api/supervisor/respond` | Twilio webhook handling keypad digits (`1`, `2`, `3`) |
| | `GET /api/escalation/{id}/status` | Retrieves current escalation state |
| | `GET /api/twiml/{escalationId}` | Serves TwiML voice script to Twilio |

### Python ML & Telemetry (`:8000` & `:8765`)

| Service | Endpoint | Description |
|---|---|---|
| **ML API (:8000)** | `GET /fleet/status` | Current fleet health snapshot |
| | `POST /predict/equipment` | Equipment anomaly & failure inference |
| | `POST /predict/production` | Production batch scrap probability inference |
| | `POST /predict/supplychain` | Stockout probability & days-remaining inference |
| | `POST /agent/run` | Direct agent execution endpoint |
| **Telemetry (:8765)** | `GET /simulate/status` | Current live telemetry snapshot for `M1`–`M12` |
| | `GET /simulate/trigger-anomaly/{machineId}` | Injects progressive sensor degradation on target machine |
| | `POST /demo/trigger-cascade` | Triggers a coordinated equipment + production + supply-chain cascade |

### WebSocket Streams
- `ws://localhost:8080/ws` — Frontend-facing relay (`SENSOR_UPDATE`, `AGENT_ACTION`, `ESCALATION_PLACED`, `SUPERVISOR_RESPONSE`, `INCIDENT_RESOLVED`, `DEMO_RESET`)
- `ws://localhost:8000/ws/sensor-stream` — Bridged live telemetry stream
- `ws://localhost:8765/ws` — Raw telemetry feed

---

## Component Documentation

- **Backend API & Twilio Integration**: [`ignitrix-master/README.md`](ignitrix-master/README.md)
- **ML Models, Agents & Telemetry Schemas**: [`aiml/README.md`](aiml/README.md)
- **UI Design System**: [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md)
