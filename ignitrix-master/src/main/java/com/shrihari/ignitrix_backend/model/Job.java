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
@Table(name = "jobs")
public class Job {

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "machine_id")
    private String machineId;

    @Column(name = "product_type")
    private String productType;

    @Column(name = "units_total")
    private Integer unitsTotal;

    @Column(name = "units_completed")
    private Integer unitsCompleted;

    @Column(name = "status")
    private String status;

    @Column(name = "oem_customer")
    private String oemCustomer;

    @Column(name = "delivery_deadline")
    private String deliveryDeadline;

    @Column(name = "halt_reason")
    private String haltReason;

    @Column(name = "halted_at")
    private String haltedAt;

    @Column(name = "tooling_required")
    private String toolingRequired;

    @Column(name = "created_at")
    private String createdAt;
}