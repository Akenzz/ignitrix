package com.shrihari.ignitrix_backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shrihari.ignitrix_backend.dto.AgentRunRequestDto;
import com.shrihari.ignitrix_backend.websocket.FrontendWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class WebSocketRelayService {

    private final DatabaseService databaseService;
    private final PythonProxyService pythonProxyService;
    private final FrontendWebSocketHandler frontendWebSocketHandler;
    private final ObjectMapper objectMapper;

    private final ConcurrentHashMap<String, Instant> lastPersistedAt = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Double> lastAnomalyScore = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Boolean> activeIncidentByMachine = new ConcurrentHashMap<>();

    public void processSensorMessage(String payload) {
        try {
            Map<String, Object> message = objectMapper.readValue(payload, new TypeReference<>() {});
            String machineId = asString(message.get("machine_id"));
            Map<String, Object> readings = asMap(message.get("readings"));
            Map<String, Object> mlScores = asMap(message.get("ml_scores"));
            double anomalyScore = asDouble(mlScores.get("equipment_anomaly_score"));
            Instant now = Instant.now();

            if (machineId != null && anomalyScore > 0.65 && shouldPersist(machineId, anomalyScore, now)) {
                double healthScore = Math.max(0.05, 1.0 - anomalyScore * 0.85);
                databaseService.updateMachineScore(machineId, healthScore, readings);
                lastPersistedAt.put(machineId, now);
                lastAnomalyScore.put(machineId, anomalyScore);
            }

            frontendWebSocketHandler.broadcast(payload);

            if (machineId != null && anomalyScore > 0.85) {
                if (!Boolean.TRUE.equals(activeIncidentByMachine.get(machineId))) {
                    var incident = databaseService.createIncident("equipment", machineId, "critical", 200000.0);
                    activeIncidentByMachine.put(machineId, true);
                    pythonProxyService.triggerAgentAsync(AgentRunRequestDto.builder()
                            .agentType("supervisor")
                            .params(Map.of(
                                    "machine_id", machineId,
                                    "incident_id", incident.getId(),
                                    "anomaly_score", anomalyScore,
                                    "source", "sensor_stream"
                            ))
                            .build());
                }
            } else if (machineId != null && anomalyScore < 0.65) {
                activeIncidentByMachine.remove(machineId);
            }
        } catch (Exception ex) {
            frontendWebSocketHandler.broadcast(payload);
        }
    }

    private boolean shouldPersist(String machineId, double anomalyScore, Instant now) {
        Instant lastPersist = lastPersistedAt.get(machineId);
        if (lastPersist == null) {
            return true;
        }

        long secondsSinceLastPersist = Duration.between(lastPersist, now).toSeconds();
        if (secondsSinceLastPersist >= 15) {
            return true;
        }

        Double previousScore = lastAnomalyScore.get(machineId);
        if (previousScore == null) {
            return true;
        }

        return Math.abs(previousScore - anomalyScore) >= 0.05;
    }

    private static Map<String, Object> asMap(Object value) {
        if (value instanceof Map<?, ?> map) {
            return (Map<String, Object>) map;
        }
        return Map.of();
    }

    private static String asString(Object value) {
        return value == null ? null : value.toString();
    }

    private static double asDouble(Object value) {
        if (value == null) {
            return 0.0;
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (Exception ex) {
            return 0.0;
        }
    }
}