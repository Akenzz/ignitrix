# Ignitrix

Ignitrix is a smart manufacturing demo that combines a Python AI layer with a Java Spring Boot backend.

## Repository Layout

- `aiml/` - Python ML API, simulator, MCP tools, agents, and demo database setup
- `ignitrix_backend/` - Java backend API gateway, WebSocket relay, database layer, and Twilio integration

## System Overview

- The React frontend talks to the Java backend on port `8080`
- The Java backend proxies requests to the Python services
- The Python ML API runs on port `8000`
- The Python MCP server runs on port `8001`
- The Python simulator runs on port `8765`

## Documentation

- [Python AI / service reference](aiml/README.md)
- [Java backend README](ignitrix_backend/README.md)

## Quick Start

Run the Python services first, then start the Java backend.

### Python side

See [aiml/README.md](aiml/README.md) for the exact commands and contract details.

### Java backend

See [ignitrix_backend/README.md](ignitrix_backend/README.md) for backend setup, endpoints, Swagger, and Twilio/ngrok notes.

## Current Notes

- The backend is currently configured for PostgreSQL.
- The Python demo services use their own local demo database.
- Swagger UI is available from the backend at `/swagger-ui/index.html` once the app is running.
