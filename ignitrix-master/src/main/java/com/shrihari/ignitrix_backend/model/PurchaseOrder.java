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
@Table(name = "purchase_orders")
public class PurchaseOrder {

    @Id
    @Column(name = "po_number")
    private String poNumber;

    @Column(name = "sku_id")
    private String skuId;

    @Column(name = "supplier_id")
    private String supplierId;

    @Column(name = "qty")
    private Integer qty;

    @Column(name = "priority")
    private String priority;

    @Column(name = "status")
    private String status;

    @Column(name = "requires_approval")
    private Integer requiresApproval;

    @Column(name = "expected_delivery")
    private String expectedDelivery;

    @Column(name = "created_at")
    private String createdAt;
}