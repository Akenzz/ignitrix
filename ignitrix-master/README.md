# Ignitrix Backend

Spring Boot backend for the Ignitrix smart manufacturing demo. This service acts as the API gateway between the React frontend and the Python AI stack, handles WebSocket relay, stores data in PostgreSQL, and owns Twilio voice-call escalation.

## What this backend does

- Serves frontend API requests on port `8080`
- Proxies fleet, machine detail, inventory, reorder, and agent requests to the Python services
- Relays sensor updates from the Python ML websocket stream to connected frontend clients
- Persists machines, incidents, escalations, agent logs, inventory, and purchase orders in PostgreSQL
- Sends Twilio voice calls and handles Twilio webhook callbacks
- Exposes Swagger/OpenAPI docs for manual testing

## Tech Stack

- Java 21
- Spring Boot 4.0.6
- Spring Web
- Spring WebSocket
- Spring Data JPA
- PostgreSQL
- Lombok
- Jackson
- Twilio Java SDK
- Springdoc OpenAPI UI

## Prerequisites

- Java 21
- Maven 3.9+
- PostgreSQL database reachable from the app
- Python services running on:
  - `http://localhost:8000` for the ML API
  - `http://localhost:8001` for MCP tools
  - `ws://localhost:8765/ws` for the simulator websocket
- Optional: ngrok for Twilio webhooks during local demos

## Configuration

The backend reads settings from `src/main/resources/application.properties`.

spring.datasource.url=jdbc:postgresql://...
spring.datasource.username=...
spring.datasource.password=...
spring.jpa.hibernate.ddl-auto=none
spring.sql.init.mode=always
twilio.account.sid=${TWILIO_ACCOUNT_SID}
twilio.auth.token=${TWILIO_AUTH_TOKEN}
twilio.from.number=${TWILIO_FROM_NUMBER}
twilio.supervisor.number=${SUPERVISOR_PHONE_NUMBER}

python.ml.url=http://localhost:8000
python.mcp.url=http://localhost:8001
python.simulator.ws=ws://localhost:8765/ws
python.sensor.stream.ws=ws://localhost:8000/ws/sensor-stream
python.sensor.stream.enabled=false

twilio.account.sid=${TWILIO_ACCOUNT_SID}
twilio.auth.token=${TWILIO_AUTH_TOKEN}
twilio.from.number=${TWILIO_FROM_NUMBER}
twilio.supervisor.number=${SUPERVISOR_PHONE_NUMBER}

app.public.url=${APP_PUBLIC_URL:}
```

**Note:**
- The backend will only connect to the simulator websocket if `python.sensor.stream.enabled=true`.
- For testing, keep `python.sensor.stream.enabled=false` to avoid unnecessary API usage or credit consumption.
- If enabled, the reconnect delay is 30 seconds to prevent spamming.

## Running the backend

1. Make sure PostgreSQL is available and the database schema is initialized.
2. Start the Python ML services if you want live proxying and websocket relay.
3. Start the Spring Boot app:

```bash
./mvnw spring-boot:run
```

4. Open Swagger UI:

```text
http://localhost:8080/swagger-ui/index.html
```

## API Endpoints

### System

- `GET /api/health` - checks Java, Python, and simulator availability
- `POST /api/demo/reset` - resets demo machine scores and resolves open incidents

**Sample response: `GET /api/health`**
```json
{
  "java": "ok",
  "python": "ok",
  "simulator": "ok"
}
```

**Sample response: `POST /api/demo/reset`**
```json
{
  "status": "ok",
  "machines_reset": 12,
  "incidents_resolved": 3
}
```

### Fleet

- `GET /api/fleet` - returns fleet summary
- `GET /api/machine/{id}` - returns a single machine detail view

**Sample response: `GET /api/fleet`**
```json
[
  {
    "machineId": "M1",
    "name": "CNC Mill A1",
    "type": "CNC Mill",
    "status": "running",
    "healthScore": 0.92,
    "toolingType": "milling",
    "location": "Line A",
    "currentAnomalyScore": 0.08
  }
]
```

### Agent

- `POST /api/agent/run` - forwards a request to the Python agent and saves the log

**Sample response: `POST /api/agent/run`**
```json
{
  "agent_type": "maintenance",
  "input_summary": "{\"machine_id\":\"M1\"}",
  "reasoning_trace": "Checked machine health and recommended inspection.",
  "actions_taken": "[\"get_machine_status\",\"schedule_maintenance\"]"
}
```

### Inventory

- `GET /api/inventory` - returns inventory with danger-zone calculation
- `POST /api/inventory/reorder` - forwards a reorder request to MCP and saves the PO

**Sample response: `GET /api/inventory`**
```json
[
  {
    "skuId": "SKU-BEARING-7204",
    "skuName": "Angular Contact Bearing 7204",
    "qtyOnHand": 34,
    "daysRemaining": 17.0,
    "leadTimeDays": 7.0,
    "dangerZone": false
  }
]
```

**Sample response: `POST /api/inventory/reorder`**
```json
{
  "poNumber": "PO-1024",
  "expectedDelivery": "2026-05-03",
  "estimatedCost": 17100.0,
  "requiresApproval": false,
  "priority": "normal"
}
```

### Incidents

- `GET /api/incidents` - returns incident history with optional filtering
- `GET /api/incidents/open` - returns open incidents only
- `POST /api/incidents/{id}/resolve` - resolves an incident

**Sample response: `GET /api/incidents/open`**
```json
[
  {
    "incidentId": "INC-1001",
    "type": "equipment",
    "machineId": "M1",
    "severity": "high",
    "status": "open",
    "financialImpactInr": 210000.0,
    "agentType": "maintenance"
  }
]
```

### Escalation

- `POST /api/escalate` - creates an escalation and places a Twilio call when configured
- `POST /api/supervisor/respond` - Twilio webhook callback for keypad responses
- `GET /api/escalation/{id}/status` - polls escalation status
- `GET /api/twiml/{escalationId}` - returns the TwiML used for the call flow

**Sample response: `POST /api/escalate`**
```json
{
  "escalationId": 1,
  "callPlaced": true
}
```

**Sample response: `GET /api/escalation/1/status`**
```json
{
  "escalationId": 1,
  "status": "pending",
  "responseAt": null
}
```

## WebSocket

- Frontend websocket endpoint: `ws://localhost:8080/ws`
- SockJS fallback: `/ws-sockjs`
- Python simulator websocket source: `ws://localhost:8765`
- Python ML relay source: `ws://localhost:8000/ws/sensor-stream`

Frontend clients receive broadcast messages such as:

- `SENSOR_UPDATE`
- `AGENT_ACTION`
- `ESCALATION_PLACED`
- `SUPERVISOR_RESPONSE`
- `INCIDENT_RESOLVED`
- `DEMO_RESET`

## Twilio setup for local demos

Twilio webhooks need a public HTTPS URL.

1. Install ngrok.
2. Run `ngrok http 8080`.
3. Copy the generated HTTPS URL.
4. Set `APP_PUBLIC_URL` to that URL.
5. In Twilio, point the voice webhook to:

```text
https://<your-ngrok-domain>/api/supervisor/respond
```

## Demo reset

For repeatable demos, use `POST /api/demo/reset` to:

- reset machine health to baseline
- clear active sensor-side state in the backend
- resolve open incidents

## Notes

- The backend is currently configured for PostgreSQL, not SQLite.
- If the Python services are unavailable, several endpoints fall back to database-backed responses where possible.
- Swagger docs are available through Springdoc at `/swagger-ui/index.html` and `/v3/api-docs`.
