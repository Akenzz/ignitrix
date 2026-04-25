package com.shrihari.ignitrix_backend.service;

import com.shrihari.ignitrix_backend.dto.DemoResetResponseDto;
import com.shrihari.ignitrix_backend.dto.IncidentTraceDto;
import com.shrihari.ignitrix_backend.dto.InventoryWithDangerFlagDto;
import com.shrihari.ignitrix_backend.model.AgentLog;
import com.shrihari.ignitrix_backend.model.Escalation;
import com.shrihari.ignitrix_backend.model.Incident;
import com.shrihari.ignitrix_backend.model.Inventory;
import com.shrihari.ignitrix_backend.model.Machine;
import com.shrihari.ignitrix_backend.model.PurchaseOrder;
import com.shrihari.ignitrix_backend.model.Supplier;
import com.shrihari.ignitrix_backend.repository.AgentLogRepository;
import com.shrihari.ignitrix_backend.repository.EscalationRepository;
import com.shrihari.ignitrix_backend.repository.IncidentRepository;
import com.shrihari.ignitrix_backend.repository.InventoryRepository;
import com.shrihari.ignitrix_backend.repository.JobRepository;
import com.shrihari.ignitrix_backend.repository.MachineRepository;
import com.shrihari.ignitrix_backend.repository.MaintenanceScheduleRepository;
import com.shrihari.ignitrix_backend.repository.PurchaseOrderRepository;
import com.shrihari.ignitrix_backend.repository.SupplierRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class DatabaseService {

    private final MachineRepository machineRepository;
    private final JobRepository jobRepository;
    private final InventoryRepository inventoryRepository;
    private final SupplierRepository supplierRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final MaintenanceScheduleRepository maintenanceScheduleRepository;
    private final EscalationRepository escalationRepository;
    private final AgentLogRepository agentLogRepository;
    private final IncidentRepository incidentRepository;
    private final EntityManager entityManager;

    public Machine updateMachineScore(String machineId, Double healthScore, Map<String, ?> sensorReadings) {
        Machine machine = machineRepository.findById(machineId)
                .orElseThrow(() -> new IllegalArgumentException("Machine not found: " + machineId));

        machine.setHealthScore(healthScore);
        machine.setCurrentAnomalyScore(round(scoreToAnomaly(healthScore)));
        machine.setLastSensorTimestamp(Instant.now().toString());
        machine.setSpindleVibrationRms(readDouble(sensorReadings, "spindle_vibration_rms", machine.getSpindleVibrationRms()));
        machine.setMotorTorqueCurrent(readDouble(sensorReadings, "motor_torque_current", machine.getMotorTorqueCurrent()));
        machine.setSpindleTemp(readDouble(sensorReadings, "spindle_temp", machine.getSpindleTemp()));
        machine.setCuttingForceVariance(readDouble(sensorReadings, "cutting_force_variance", machine.getCuttingForceVariance()));
        machine.setCoolantFlowRate(readDouble(sensorReadings, "coolant_flow_rate", machine.getCoolantFlowRate()));
        machine.setAxisPositionError(readDouble(sensorReadings, "axis_position_error", machine.getAxisPositionError()));
        machine.setSpindleSpeedDeviation(readDouble(sensorReadings, "spindle_speed_deviation", machine.getSpindleSpeedDeviation()));
        machine.setPowerConsumptionDelta(readDouble(sensorReadings, "power_consumption_delta", machine.getPowerConsumptionDelta()));
        machine.setStatus("running");
        return machineRepository.save(machine);
    }

    public AgentLog saveAgentLog(String agentType, String inputSummary, String reasoningTrace, String actionsJson) {
        AgentLog agentLog = AgentLog.builder()
                .agentType(agentType)
                .inputSummary(inputSummary)
                .reasoningTrace(reasoningTrace)
                .actionsTaken(actionsJson)
                .createdAt(Instant.now().toString())
                .incidentId(null)
                .build();
        return agentLogRepository.save(agentLog);
    }

    public Incident createIncident(String type, String machineId, String severity, Double financialImpactInr) {
        Incident incident = Incident.builder()
                .id(generateIncidentId())
                .type(type)
                .machineId(machineId)
                .skuId(null)
                .severity(severity)
                .status("open")
                .financialImpactInr(financialImpactInr)
                .createdAt(Instant.now().toString())
                .resolvedAt(null)
                .build();
        return incidentRepository.save(incident);
    }

    public Incident resolveIncident(String incidentId) {
        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new IllegalArgumentException("Incident not found: " + incidentId));
        incident.setStatus("resolved");
        incident.setResolvedAt(Instant.now().toString());
        return incidentRepository.save(incident);
    }

    public Escalation saveEscalation(String message, String severity, String channel, String incidentId) {
        String machineId = null;
        if (incidentId != null) {
            machineId = incidentRepository.findById(incidentId)
                    .map(Incident::getMachineId)
                    .orElse(null);
        }

        Escalation escalation = Escalation.builder()
                .machineId(machineId)
                .message(message)
                .severity(severity)
                .channel(channel)
                .status("pending")
                .createdAt(Instant.now().toString())
                .resolvedAt(null)
                .supervisorResponse(null)
                .build();
        return escalationRepository.save(escalation);
    }

    public Escalation updateEscalationResponse(Long escalationId, String response) {
        Escalation escalation = escalationRepository.findById(escalationId)
                .orElseThrow(() -> new IllegalArgumentException("Escalation not found: " + escalationId));
        escalation.setSupervisorResponse(response);
        escalation.setResolvedAt(Instant.now().toString());
        escalation.setStatus(normalizeEscalationStatus(response));
        return escalationRepository.save(escalation);
    }

        public PurchaseOrder savePurchaseOrder(
            String poNumber,
            String skuId,
            String supplierId,
            Integer qty,
            String priority,
            Boolean requiresApproval,
            String expectedDelivery
        ) {
        PurchaseOrder order = PurchaseOrder.builder()
            .poNumber(poNumber)
            .skuId(skuId)
            .supplierId(supplierId)
            .qty(qty == null ? 0 : qty)
            .priority(priority == null ? "normal" : priority)
            .status("created")
            .requiresApproval(Boolean.TRUE.equals(requiresApproval) ? 1 : 0)
            .expectedDelivery(expectedDelivery == null ? "unknown" : expectedDelivery)
            .createdAt(Instant.now().toString())
            .build();
        return purchaseOrderRepository.save(order);
        }

    @Transactional(readOnly = true)
    public List<IncidentTraceDto> getOpenIncidents() {
        return getIncidents("open", null, 50);
    }

    @Transactional(readOnly = true)
    public List<IncidentTraceDto> getIncidents(String status, String severity, int limit) {
        StringBuilder sql = new StringBuilder();
        sql.append("SELECT i.id, i.type, i.machine_id, i.sku_id, i.severity, i.status, i.financial_impact_inr, ");
        sql.append("i.created_at, i.resolved_at, al.agent_type, al.input_summary, al.reasoning_trace, al.actions_taken ");
        sql.append("FROM incidents i ");
        sql.append("LEFT JOIN agent_logs al ON al.incident_id = i.id ");
        sql.append("WHERE 1 = 1 ");
        if (status != null && !status.isBlank()) {
            sql.append("AND i.status = :status ");
        }
        if (severity != null && !severity.isBlank()) {
            sql.append("AND i.severity = :severity ");
        }
        sql.append("ORDER BY i.created_at DESC LIMIT :limit");

        var query = entityManager.createNativeQuery(sql.toString());
        if (status != null && !status.isBlank()) {
            query.setParameter("status", status);
        }
        if (severity != null && !severity.isBlank()) {
            query.setParameter("severity", severity);
        }
        query.setParameter("limit", limit);

        @SuppressWarnings("unchecked")
        List<Object[]> rows = query.getResultList();
        List<IncidentTraceDto> incidents = new ArrayList<>();
        for (Object[] row : rows) {
            incidents.add(IncidentTraceDto.builder()
                    .incidentId(asString(row[0]))
                    .type(asString(row[1]))
                    .machineId(asString(row[2]))
                    .skuId(asString(row[3]))
                    .severity(asString(row[4]))
                    .status(asString(row[5]))
                    .financialImpactInr(asDouble(row[6]))
                    .createdAt(asString(row[7]))
                    .resolvedAt(asString(row[8]))
                    .agentType(asString(row[9]))
                    .inputSummary(asString(row[10]))
                    .reasoningTrace(asString(row[11]))
                    .actionsTaken(asString(row[12]))
                    .build());
        }
        return incidents;
    }

    @Transactional(readOnly = true)
    public List<InventoryWithDangerFlagDto> getInventoryWithDangerFlags() {
        String sql = """
                SELECT i.sku_id, i.sku_name, i.qty_on_hand, i.unit_cost, i.reorder_point,
                       i.daily_burn_rate, i.category, s.id AS supplier_id, s.name AS supplier_name,
                       ss.lead_time_days
                FROM inventory i
                LEFT JOIN supplier_skus ss ON ss.sku_id = i.sku_id
                LEFT JOIN suppliers s ON s.id = ss.supplier_id
                ORDER BY i.sku_id, ss.lead_time_days ASC
                """;
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery(sql).getResultList();
        Map<String, InventoryWithDangerFlagDto> deduped = new LinkedHashMap<>();
        for (Object[] row : rows) {
            String skuId = asString(row[0]);
            InventoryWithDangerFlagDto existing = deduped.get(skuId);
            if (existing == null) {
                double daysRemaining = calculateDaysRemaining(row[2], row[5]);
                double leadTimeDays = asDouble(row[9]);
                boolean dangerZone = leadTimeDays > 0 && daysRemaining < leadTimeDays;
                deduped.put(skuId, InventoryWithDangerFlagDto.builder()
                        .skuId(skuId)
                        .skuName(asString(row[1]))
                        .qtyOnHand(asInteger(row[2]))
                        .unitCost(asDouble(row[3]))
                        .reorderPoint(asInteger(row[4]))
                        .dailyBurnRate(asDouble(row[5]))
                        .category(asString(row[6]))
                        .daysRemaining(round(daysRemaining))
                        .leadTimeDays(round(leadTimeDays))
                        .dangerZone(dangerZone)
                        .supplierId(asString(row[7]))
                        .supplierName(asString(row[8]))
                        .build());
            }
        }
        return List.copyOf(deduped.values());
    }

    @Transactional(readOnly = true)
    public List<Machine> getAllMachines() {
        return machineRepository.findAllByOrderByIdAsc();
    }

    @Transactional(readOnly = true)
    public Machine getMachine(String machineId) {
        return machineRepository.findById(machineId)
                .orElseThrow(() -> new IllegalArgumentException("Machine not found: " + machineId));
    }

    @Transactional(readOnly = true)
    public Inventory getInventory(String skuId) {
        return inventoryRepository.findById(skuId)
                .orElseThrow(() -> new IllegalArgumentException("Inventory item not found: " + skuId));
    }

    @Transactional(readOnly = true)
    public Supplier getSupplier(String supplierId) {
        return supplierRepository.findById(supplierId)
                .orElseThrow(() -> new IllegalArgumentException("Supplier not found: " + supplierId));
    }

    @Transactional(readOnly = true)
    public PurchaseOrder getPurchaseOrder(String poNumber) {
        return purchaseOrderRepository.findById(poNumber)
                .orElseThrow(() -> new IllegalArgumentException("Purchase order not found: " + poNumber));
    }

    @Transactional(readOnly = true)
    public Escalation getEscalation(Long escalationId) {
        return escalationRepository.findById(escalationId)
                .orElseThrow(() -> new IllegalArgumentException("Escalation not found: " + escalationId));
    }

    public DemoResetResponseDto resetDemoState() {
        List<Machine> machines = machineRepository.findAll();
        for (Machine machine : machines) {
            machine.setHealthScore(0.92);
            machine.setCurrentAnomalyScore(0.08);
            machine.setStatus("running");
            machine.setLastSensorTimestamp(null);
        }
        machineRepository.saveAll(machines);

        int incidentsResolved = entityManager.createNativeQuery("UPDATE incidents SET status = 'resolved', resolved_at = :now WHERE status = 'open'")
                .setParameter("now", Instant.now().toString())
                .executeUpdate();

        return DemoResetResponseDto.builder()
                .status("ok")
                .machinesReset(machines.size())
                .incidentsResolved(incidentsResolved)
                .build();
    }

    private static Double readDouble(Map<String, ?> values, String key, Double fallback) {
        Object value = values == null ? null : values.get(key);
        if (value == null) {
            return fallback;
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    private static String generateIncidentId() {
        return "INC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private static String normalizeEscalationStatus(String response) {
        if (response == null) {
            return "pending";
        }
        String normalized = response.trim().toLowerCase();
        if (Objects.equals(normalized, "1") || normalized.contains("approve")) {
            return "approved";
        }
        if (Objects.equals(normalized, "2") || normalized.contains("reject")) {
            return "rejected";
        }
        if (Objects.equals(normalized, "3") || normalized.contains("conference")) {
            return "conference";
        }
        return "pending";
    }

    private static double scoreToAnomaly(Double healthScore) {
        if (healthScore == null) {
            return 0.0;
        }
        return Math.max(0.0, 1.0 - healthScore);
    }

    private static double calculateDaysRemaining(Object qty, Object burnRate) {
        double quantity = asDouble(qty);
        double burn = Math.max(1.0, asDouble(burnRate));
        return quantity / burn;
    }

    private static double asDouble(Object value) {
        if (value == null) {
            return 0.0;
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (NumberFormatException ex) {
            return 0.0;
        }
    }

    private static Integer asInteger(Object value) {
        if (value == null) {
            return 0;
        }
        try {
            return (int) Math.round(Double.parseDouble(value.toString()));
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    private static String asString(Object value) {
        return value == null ? null : value.toString();
    }

    private static Double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}