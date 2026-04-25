package com.shrihari.ignitrix_backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "incidents")
public class Incident {

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "type")
    private String type;

    @Column(name = "machine_id")
    private String machineId;

    @Column(name = "sku_id")
    private String skuId;

    @Column(name = "severity")
    private String severity;

    @Column(name = "status")
    private String status;

    @Column(name = "financial_impact_inr")
    private Double financialImpactInr;

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "resolved_at")
    private String resolvedAt;
}