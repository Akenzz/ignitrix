package com.shrihari.ignitrix_backend.controller;

import com.shrihari.ignitrix_backend.dto.IncidentTraceDto;
import com.shrihari.ignitrix_backend.model.Incident;
import com.shrihari.ignitrix_backend.service.DatabaseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/incidents")
@Tag(name = "Incidents", description = "Incident visibility, filtering, and resolution endpoints")
public class IncidentController {

    private final DatabaseService databaseService;

    @GetMapping("/open")
    @Operation(summary = "Get open incidents", description = "Returns the current open incident list for the dashboard.")
    public List<IncidentTraceDto> getOpenIncidents() {
        return databaseService.getOpenIncidents();
    }

    @GetMapping
    @Operation(summary = "Get incident history", description = "Returns incidents filtered by status, severity, and limit.")
    public List<IncidentTraceDto> getIncidents(
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "severity", required = false) String severity,
            @RequestParam(value = "limit", defaultValue = "50") int limit
    ) {
        int safeLimit = Math.max(1, Math.min(limit, 200));
        return databaseService.getIncidents(status, severity, safeLimit);
    }

    @PostMapping("/{id}/resolve")
    @Operation(summary = "Resolve incident", description = "Marks a stored incident as resolved.")
    public Incident resolveIncident(@PathVariable("id") String id) {
        return databaseService.resolveIncident(id);
    }
}