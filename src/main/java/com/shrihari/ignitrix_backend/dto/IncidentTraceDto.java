package com.shrihari.ignitrix_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class IncidentTraceDto {
    private String incidentId;
    private String type;
    private String machineId;
    private String skuId;
    private String severity;
    private String status;
    private Double financialImpactInr;
    private String createdAt;
    private String resolvedAt;
    private String agentType;
    private String inputSummary;
    private String reasoningTrace;
    private String actionsTaken;
}