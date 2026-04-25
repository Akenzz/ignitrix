package com.shrihari.ignitrix_backend.controller;

import com.shrihari.ignitrix_backend.dto.InventoryItemDto;
import com.shrihari.ignitrix_backend.dto.InventoryReorderRequestDto;
import com.shrihari.ignitrix_backend.dto.InventoryReorderResponseDto;
import com.shrihari.ignitrix_backend.service.PythonProxyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/inventory")
@Tag(name = "Inventory", description = "Inventory and reorder management endpoints")
public class InventoryController {

    private final PythonProxyService pythonProxyService;

    @GetMapping
    @Operation(summary = "Get inventory", description = "Returns inventory items with lead-time and danger-zone information.")
    public List<InventoryItemDto> getInventory() {
        return pythonProxyService.getInventory();
    }

    @PostMapping("/reorder")
    @Operation(summary = "Trigger reorder", description = "Submits a reorder request and returns the purchase order details or a fallback response.")
    public InventoryReorderResponseDto reorder(@RequestBody InventoryReorderRequestDto request) {
        return pythonProxyService.triggerReorder(request);
    }
}