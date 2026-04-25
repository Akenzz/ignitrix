package com.shrihari.ignitrix_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryReorderResponseDto {
    private String poNumber;
    private String expectedDelivery;
    private Double estimatedCost;
    private Boolean requiresApproval;
    private String priority;
}