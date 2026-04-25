import { normalizeAgentLog } from "@/lib/api/agentApi";
import { normalizeEscalation, startEscalationPolling } from "@/lib/api/escalationApi";
import { addAgentLog } from "@/store/actions/agentActions";
import {
  placeEscalation,
  handleSupervisorResponse,
  dismissEscalation,
} from "@/store/actions/escalationActions";
import { applySensorUpdate } from "@/store/actions/machineActions";
import { resetDashboard } from "@/store/actions/systemActions";
import type { RawAgentLog } from "@/types/agent";
import type { RawEscalationEvent } from "@/types/escalation";
import type { RawSensorUpdate } from "@/types/machine";

// ─── Event types ──────────────────────────────────────────────────────────────
// Must match exactly what backend broadcasts on ws://localhost:8080/ws

type WsEventType =
  | "SENSOR_UPDATE"
  | "AGENT_ACTION"
  | "ESCALATION_PLACED"
  | "SUPERVISOR_RESPONSE"
  | "INCIDENT_RESOLVED"
  | "DEMO_RESET";

type WsMessage = {
  type: WsEventType;
  payload: unknown;
};

// ─── Active polling cleanup ───────────────────────────────────────────────────
// Stored outside connectWebSocket so it survives reconnects
// Cancelled when SUPERVISOR_RESPONSE arrives or INCIDENT_RESOLVED fires

let stopPolling: (() => void) | null = null;

const cancelPolling = () => {
  if (stopPolling) {
    stopPolling();
    stopPolling = null;
  }
};

// ─── WebSocket connection ─────────────────────────────────────────────────────
// Call once on app mount in app/page.tsx inside useEffect
// Returns cleanup function for useEffect return

export const connectWebSocket = (url: string): (() => void) => {
  const socket = new WebSocket(url);

  socket.onopen = () => {
    console.log("[WS] Connected:", url);
  };

  socket.onmessage = (event: MessageEvent) => {
    let message: WsMessage;

    try {
      message = JSON.parse(event.data) as WsMessage;
    } catch {
      console.error("[WS] Failed to parse message:", event.data);
      return;
    }

    switch (message.type) {

      case "SENSOR_UPDATE": {
        // High frequency event — arrives every 5 seconds per machine
        // Only patches changed sensor fields, does not replace full machine
        applySensorUpdate(message.payload as RawSensorUpdate);
        break;
      }

      case "AGENT_ACTION": {
        // Normalize raw backend shape before pushing to store
        // reasoning_trace: string → string[]
        // actions_taken: JSON string → string[]
        const normalized = normalizeAgentLog(message.payload as RawAgentLog);
        addAgentLog(normalized);
        break;
      }

      case "ESCALATION_PLACED": {
        // Normalize and push to store — banner will appear immediately
        const raw = message.payload as RawEscalationEvent;
        const escalation = normalizeEscalation(raw);
        placeEscalation(escalation);

        // Start polling as fallback in case SUPERVISOR_RESPONSE WS event is missed
        // Polling stops automatically once response !== null
        stopPolling = startEscalationPolling(
          raw.escalationId,
          ({ response, responseAt }) => {
            if (response !== null) {
              handleSupervisorResponse(response, responseAt);
              cancelPolling();
            }
          }
        );
        break;
      }

      case "SUPERVISOR_RESPONSE": {
        // Primary path for supervisor response — faster than polling
        // Cancel polling since we got the response via WebSocket
        const { response, responseAt } = message.payload as {
          response: "approved" | "rejected";
          responseAt: string;
        };
        handleSupervisorResponse(response, responseAt);
        cancelPolling();
        break;
      }

      case "INCIDENT_RESOLVED": {
        // Wait 5s so user sees final escalation state before banner clears
        cancelPolling();
        setTimeout(() => dismissEscalation(), 5000);
        break;
      }

      case "DEMO_RESET": {
        // Backend wiped all state — clear store and stop any active polling
        cancelPolling();
        resetDashboard();
        // page.tsx re-fetches fleet, inventory, incidents after store clears
        // That re-fetch is triggered by a useEffect watching isResetting in the store
        break;
      }

      default: {
        console.warn("[WS] Unknown event type:", (message as WsMessage).type);
      }
    }
  };

  socket.onerror = (err) => {
    console.error("[WS] Error:", err);
  };

  socket.onclose = () => {
    console.log("[WS] Disconnected");
    cancelPolling();
    // TODO: Add exponential backoff reconnect for production
    // For hackathon: manual page refresh is acceptable
  };

  return () => {
    cancelPolling();
    socket.close();
  };
};