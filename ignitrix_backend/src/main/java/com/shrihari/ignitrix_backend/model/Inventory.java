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
@Table(name = "inventory")
public class Inventory {

    @Id
    @Column(name = "sku_id")
    private String skuId;

    @Column(name = "sku_name")
    private String skuName;

    @Column(name = "qty_on_hand")
    private Integer qtyOnHand;

    @Column(name = "unit_cost")
    private Double unitCost;

    @Column(name = "reorder_point")
    private Integer reorderPoint;

    @Column(name = "daily_burn_rate")
    private Double dailyBurnRate;

    @Column(name = "category")
    private String category;
}