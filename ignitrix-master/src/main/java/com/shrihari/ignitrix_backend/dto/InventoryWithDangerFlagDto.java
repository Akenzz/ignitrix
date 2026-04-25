package com.shrihari.ignitrix_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryWithDangerFlagDto {
    private String skuId;
    private String skuName;
    private Integer qtyOnHand;
    private Double unitCost;
    private Integer reorderPoint;
    private Double dailyBurnRate;
    private String category;
    private Double daysRemaining;
    private Double leadTimeDays;
    private Boolean dangerZone;
    private String supplierId;
    private String supplierName;
}