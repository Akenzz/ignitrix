# BharatAuto ColdGuard ML System API

Welcome to the backend ML system integration documentation for BharatAuto ColdGuard. This README provides the system output from the latest test runs and instructions on how to use the API endpoints.

## 1. Terminal Problems Explained
The "problems" tab in your IDE/terminal was showing errors because the Python type checker (like Pyright or Pylance) was missing the correct `PYTHONPATH`. 
- The project runs correctly, but the IDE was unable to resolve imports like `aiml.shared` because the root workspace folder wasn't added to the Python path. 
- There were also minor type checker strictness warnings on `scikit-learn` libraries which are completely harmless. You can ignore these or fix them by configuring your `.vscode/settings.json` to include `"python.analysis.extraPaths": ["./aiml"]`.

## 2. API Endpoints & Testing

After reviewing the code, the 500 errors were caused by the previous test scripts sending incorrect dummy payload structures (like `{"s1": 0.5}`). The `ml_service` strictly validates incoming payloads against the `EQUIPMENT_FEATURES`, `PRODUCTION_FEATURES`, and `SUPPLYCHAIN_FEATURES` variables.

Once updated to send the correct features, the system successfully returned `200 OK` across all endpoints! 

### Final Test Output

Here is the final system output validating all endpoints across the FastAPI app (`port 8000`) and the Simulator (`port 8765`):

```text
Endpoint                                 | Status     | Info
----------------------------------------------------------------------
1) GET /fleet/status                     | 200        | OK
2) POST /predict/equipment               | 200        | OK
3) POST /predict/production              | 200        | OK
4) POST /predict/supplychain             | 200        | OK
5) POST /agent/run maintenance           | 200        | OK
6) POST /agent/run production            | 200        | OK
7) POST /agent/run supplychain           | 200        | OK
8) POST /agent/run orchestrator          | 200        | OK
9) GET /simulate/status                  | 200        | OK
10) GET /simulate/trigger-anomaly/M7     | 200        | OK
11) POST /demo/trigger-cascade           | 200        | OK
WS) ws://localhost:8000/ws/sensor-stream | OK         | Msg Received
```

## 3. How to Start the Services
To run the full backend for development, use two separate terminal windows.

**Terminal 1: Start the ML Service API**
```bash
source aiml/venv/bin/activate
uvicorn aiml.api.ml_service:APP --port 8000 --host 0.0.0.0
```

**Terminal 2: Start the Sensor Simulator**
```bash
source aiml/venv/bin/activate
python aiml/simulator/sensor_simulator.py
```

## 4. Notes for the Backend Developer

- **Payload Structures**: When calling `/predict/...` routes from the Java backend, ensure you strictly match the feature names exported in `aiml/shared.py`.
- **Agents**: The agent execution can take around 5-10 seconds due to the LLM generation time (Groq). Make sure the Java HTTP client timeout is configured to wait at least 15-20 seconds.
- **Websockets**: Real-time sensor telemetry is broadcasted via websockets. The simulator streams on `ws://127.0.0.1:8765/ws`, which is bridged automatically by the ML service to `ws://127.0.0.1:8000/ws/sensor-stream`. Connect your Java or frontend clients to the 8000 port.