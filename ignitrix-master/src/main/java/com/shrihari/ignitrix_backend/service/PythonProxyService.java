package com.shrihari.ignitrix_backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shrihari.ignitrix_backend.dto.AgentRunRequestDto;
import com.shrihari.ignitrix_backend.dto.AgentRunResponseDto;
import com.shrihari.ignitrix_backend.dto.FleetMachineDto;
import com.shrihari.ignitrix_backend.dto.InventoryItemDto;
import com.shrihari.ignitrix_backend.dto.InventoryReorderRequestDto;
import com.shrihari.ignitrix_backend.dto.InventoryReorderResponseDto;
import com.shrihari.ignitrix_backend.dto.MachineDetailDto;
import com.shrihari.ignitrix_backend.model.Machine;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class PythonProxyService {

    private final DatabaseService databaseService;
    private final ObjectMapper objectMapper;

    @Value("${python.ml.url:http://localhost:8000}")
    private String pythonMlUrl;

    @Value("${python.mcp.url:http://localhost:8001}")
    private String pythonMcpUrl;

    private RestClient restClient() {
        return RestClient.builder()
            .baseUrl(pythonMlUrl)
            .build();
    }

    private RestClient mcpClient() {
        return RestClient.builder()
            .baseUrl(pythonMcpUrl)
            .build();
    }

    public List<FleetMachineDto> getFleetStatus() {
        try {
            String body = restClient().get()
                    .uri("/fleet/status")
                    .retrieve()
                    .body(String.class);

            Map<String, Object> parsed = objectMapper.readValue(body, new TypeReference<>() {});
            List<Map<String, Object>> machines = castList(parsed.get("machines"));
            if (machines == null) {
                return databaseService.getAllMachines().stream().map(this::toFleetMachineDto).toList();
            }
            return machines.stream().map(this::toFleetMachineDto).toList();
        } catch (Exception ex) {
            return databaseService.getAllMachines().stream().map(this::toFleetMachineDto).toList();
        }
    }

    public MachineDetailDto getMachineDetail(String machineId) {
        try {
            Map<String, Object> machine = objectMapper.convertValue(databaseService.getMachine(machineId), new TypeReference<>() {});
            Map<String, Object> request = new LinkedHashMap<>();
            request.put("machine_id", machineId);
            request.put("readings", Map.of(
                    "spindle_vibration_rms", machine.get("spindleVibrationRms"),
                    "motor_torque_current", machine.get("motorTorqueCurrent"),
                    "spindle_temp", machine.get("spindleTemp"),
                    "cutting_force_variance", machine.get("cuttingForceVariance"),
                    "coolant_flow_rate", machine.get("coolantFlowRate"),
                    "axis_position_error", machine.get("axisPositionError"),
                    "spindle_speed_deviation", machine.get("spindleSpeedDeviation"),
                    "power_consumption_delta", machine.get("powerConsumptionDelta")
            ));

                    String mlBody = restClient().post()
                    .uri("/predict/equipment")
                    .body(request)
                    .retrieve()
                        .body(String.class);
                    Map<String, Object> mlResponse = mlBody == null ? Map.of() : objectMapper.readValue(mlBody, new TypeReference<>() {});

            return MachineDetailDto.builder()
                    .machineId(machineId)
                    .name((String) machine.get("name"))
                    .type((String) machine.get("type"))
                    .status((String) machine.get("status"))
                    .healthScore(asDouble(machine.get("healthScore")))
                    .toolingType((String) machine.get("toolingType"))
                    .location((String) machine.get("location"))
                    .lastMaintenance((String) machine.get("lastMaintenance"))
                    .activeJobId((String) machine.get("activeJobId"))
                    .activeJob((String) machine.get("activeJobId"))
                    .currentAnomalyScore(asDouble(machine.get("currentAnomalyScore")))
                    .lastSensorTimestamp((String) machine.get("lastSensorTimestamp"))
                    .readings((Map<String, Object>) request.get("readings"))
                    .mlScore(mlResponse)
                    .build();
        } catch (Exception ex) {
            var machine = databaseService.getMachine(machineId);
            return MachineDetailDto.builder()
                    .machineId(machine.getId())
                    .name(machine.getName())
                    .type(machine.getType())
                    .status(machine.getStatus())
                    .healthScore(machine.getHealthScore())
                    .toolingType(machine.getToolingType())
                    .location(machine.getLocation())
                    .lastMaintenance(machine.getLastMaintenance())
                    .activeJobId(machine.getActiveJobId())
                    .activeJob(machine.getActiveJobId())
                    .currentAnomalyScore(machine.getCurrentAnomalyScore())
                    .lastSensorTimestamp(machine.getLastSensorTimestamp())
                    .readings(Map.of(
                            "spindle_vibration_rms", machine.getSpindleVibrationRms(),
                            "motor_torque_current", machine.getMotorTorqueCurrent(),
                            "spindle_temp", machine.getSpindleTemp(),
                            "cutting_force_variance", machine.getCuttingForceVariance(),
                            "coolant_flow_rate", machine.getCoolantFlowRate(),
                            "axis_position_error", machine.getAxisPositionError(),
                            "spindle_speed_deviation", machine.getSpindleSpeedDeviation(),
                            "power_consumption_delta", machine.getPowerConsumptionDelta()
                    ))
                    .mlScore(Map.of("error", "python_unavailable"))
                    .build();
        }
    }

    public List<InventoryItemDto> getInventory() {
        return databaseService.getInventoryWithDangerFlags().stream()
                .map(item -> InventoryItemDto.builder()
                        .skuId(item.getSkuId())
                        .skuName(item.getSkuName())
                        .qtyOnHand(item.getQtyOnHand())
                        .unitCost(item.getUnitCost())
                        .reorderPoint(item.getReorderPoint())
                        .dailyBurnRate(item.getDailyBurnRate())
                        .category(item.getCategory())
                        .daysRemaining(item.getDaysRemaining())
                        .dangerZone(item.getDangerZone())
                        .supplierId(item.getSupplierId())
                        .supplierName(item.getSupplierName())
                        .leadTimeDays(item.getLeadTimeDays())
                        .build())
                .toList();
    }

    public InventoryReorderResponseDto triggerReorder(InventoryReorderRequestDto request) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sku_id", request.getSkuId());
            payload.put("qty", request.getQty());
            payload.put("supplier_id", request.getSupplierId());
            payload.put("priority", request.getPriority());

                String responseBody = mcpClient().post()
                    .uri("/tools/trigger_reorder")
                    .body(payload)
                    .retrieve()
                    .body(String.class);

            Map<String, Object> response = responseBody == null
                    ? Map.of()
                    : objectMapper.readValue(responseBody, new TypeReference<>() {});

                String poNumber = asString(response.get("po_number"));
                String expectedDelivery = asString(response.get("expected_delivery"));
                Boolean requiresApproval = asBoolean(response.get("requires_approval"));
                String priority = asString(response.getOrDefault("priority", request.getPriority()));

                if (poNumber == null || poNumber.isBlank()) {
                    poNumber = "PO-FALLBACK";
                }

                databaseService.savePurchaseOrder(
                    poNumber == null ? "PO-FALLBACK" : poNumber,
                    request.getSkuId(),
                    request.getSupplierId(),
                    request.getQty(),
                    priority,
                    requiresApproval,
                    expectedDelivery
                );

                return InventoryReorderResponseDto.builder()
                .poNumber(poNumber)
                .expectedDelivery(expectedDelivery)
                .estimatedCost(asDouble(response.get("estimated_cost")))
                .requiresApproval(requiresApproval)
                .priority(priority)
                .build();
        } catch (Exception ex) {
            InventoryItemDto item = getInventory().stream()
                    .filter(inventory -> request.getSkuId().equals(inventory.getSkuId()))
                    .findFirst()
                    .orElse(null);
            double estimatedCost = item == null || item.getUnitCost() == null || request.getQty() == null
                    ? 0.0
                    : item.getUnitCost() * request.getQty();
                databaseService.savePurchaseOrder(
                    "PO-FALLBACK",
                    request.getSkuId(),
                    request.getSupplierId(),
                    request.getQty(),
                    request.getPriority(),
                    "emergency".equalsIgnoreCase(request.getPriority()),
                    "unknown"
                );
            return InventoryReorderResponseDto.builder()
                    .poNumber("PO-FALLBACK")
                    .expectedDelivery("unknown")
                    .estimatedCost(estimatedCost)
                    .requiresApproval("emergency".equalsIgnoreCase(request.getPriority()))
                    .priority(request.getPriority())
                    .build();
        }
    }

    public AgentRunResponseDto runAgent(AgentRunRequestDto request) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("agent_type", request.getAgentType());
            payload.put("params", request.getParams() == null ? Map.of() : request.getParams());

            String responseBody = restClient().post()
                    .uri("/agent/run")
                    .body(payload)
                    .retrieve()
                    .body(String.class);

            Map<String, Object> response = responseBody == null
                    ? Map.of()
                    : objectMapper.readValue(responseBody, new TypeReference<>() {});

            return AgentRunResponseDto.builder()
                    .agentType(asString(response.getOrDefault("agent_type", request.getAgentType())))
                    .inputSummary(asString(response.getOrDefault("input_summary", summarizeParams(request.getParams()))))
                    .reasoningTrace(asString(response.get("reasoning_trace")))
                    .actionsTaken(asString(response.get("actions_taken")))
                    .build();
        } catch (Exception ex) {
            log.warn("Python agent run failed, returning fallback response", ex);
            return AgentRunResponseDto.builder()
                    .agentType(request.getAgentType())
                    .inputSummary(summarizeParams(request.getParams()))
                    .reasoningTrace("python_unavailable")
                    .actionsTaken("[]")
                    .build();
        }
    }

    public void triggerAgentAsync(AgentRunRequestDto request) {
        Thread.ofVirtual().start(() -> {
            try {
                runAgent(request);
            } catch (Exception ex) {
                log.warn("Async Python agent trigger failed", ex);
            }
        });
    }

    public boolean isPythonHealthy() {
        try {
            restClient().get()
                    .uri("/fleet/status")
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private FleetMachineDto toFleetMachineDto(Map<String, Object> machine) {
        return FleetMachineDto.builder()
                .machineId(asString(machine.getOrDefault("machine_id", machine.get("id"))))
                .name(asString(machine.get("name")))
                .type(asString(machine.get("type")))
                .status(asString(machine.get("status")))
                .healthScore(asDouble(machine.get("health_score")))
                .toolingType(asString(machine.get("tooling_type")))
                .location(asString(machine.get("location")))
                .lastMaintenance(asString(machine.get("last_maintenance")))
                .activeJobId(asString(machine.get("active_job_id")))
                .activeJob(asString(machine.getOrDefault("active_job", machine.get("active_job_id"))))
                .currentAnomalyScore(asDouble(machine.get("current_anomaly_score")))
                .lastSensorTimestamp(asString(machine.get("last_sensor_timestamp")))
                .spindleVibrationRms(asDouble(machine.get("spindle_vibration_rms")))
                .motorTorqueCurrent(asDouble(machine.get("motor_torque_current")))
                .spindleTemp(asDouble(machine.get("spindle_temp")))
                .cuttingForceVariance(asDouble(machine.get("cutting_force_variance")))
                .coolantFlowRate(asDouble(machine.get("coolant_flow_rate")))
                .axisPositionError(asDouble(machine.get("axis_position_error")))
                .spindleSpeedDeviation(asDouble(machine.get("spindle_speed_deviation")))
                .powerConsumptionDelta(asDouble(machine.get("power_consumption_delta")))
                .build();
    }

    private FleetMachineDto toFleetMachineDto(Machine machine) {
        return FleetMachineDto.builder()
                .machineId(machine.getId())
                .name(machine.getName())
                .type(machine.getType())
                .status(machine.getStatus())
                .healthScore(machine.getHealthScore())
                .toolingType(machine.getToolingType())
                .location(machine.getLocation())
                .lastMaintenance(machine.getLastMaintenance())
                .activeJobId(machine.getActiveJobId())
                .activeJob(machine.getActiveJobId())
                .currentAnomalyScore(machine.getCurrentAnomalyScore())
                .lastSensorTimestamp(machine.getLastSensorTimestamp())
                .spindleVibrationRms(machine.getSpindleVibrationRms())
                .motorTorqueCurrent(machine.getMotorTorqueCurrent())
                .spindleTemp(machine.getSpindleTemp())
                .cuttingForceVariance(machine.getCuttingForceVariance())
                .coolantFlowRate(machine.getCoolantFlowRate())
                .axisPositionError(machine.getAxisPositionError())
                .spindleSpeedDeviation(machine.getSpindleSpeedDeviation())
                .powerConsumptionDelta(machine.getPowerConsumptionDelta())
                .build();
    }

    private static List<Map<String, Object>> castList(Object value) {
        if (value instanceof List<?> list) {
            return list.stream().map(item -> (Map<String, Object>) item).toList();
        }
        return null;
    }

    private static String asString(Object value) {
        return value == null ? null : value.toString();
    }

    private static Double asDouble(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (Exception ex) {
            return null;
        }
    }

    private static Boolean asBoolean(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Boolean booleanValue) {
            return booleanValue;
        }
        return Boolean.parseBoolean(value.toString());
    }

    private static String summarizeParams(Map<String, Object> params) {
        return params == null ? "{}" : params.toString();
    }
}