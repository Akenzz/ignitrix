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
public class InventoryReorderRequestDto {
    @JsonAlias("sku_id")
    private String skuId;
    private Integer qty;
    @JsonAlias("supplier_id")
    private String supplierId;
    private String priority;
}