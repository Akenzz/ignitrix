package com.shrihari.ignitrix_backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EscalateRequestDto {
    private String message;
    private String channel;
    @JsonAlias("supervisor_phone")
    private String supervisorPhone;
    @JsonAlias("incident_id")
    private String incidentId;
    @JsonAlias("financial_impact_inr")
    private Double financialImpactInr;
}