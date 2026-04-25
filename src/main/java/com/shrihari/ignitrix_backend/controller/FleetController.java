package com.shrihari.ignitrix_backend.controller;

import com.shrihari.ignitrix_backend.dto.FleetMachineDto;
import com.shrihari.ignitrix_backend.dto.MachineDetailDto;
import com.shrihari.ignitrix_backend.service.PythonProxyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
@Tag(name = "Fleet", description = "Machine fleet and machine detail endpoints")
public class FleetController {

    private final PythonProxyService pythonProxyService;

    @GetMapping("/fleet")
    @Operation(summary = "Get fleet status", description = "Returns the current fleet overview with machine health, status, and sensor context.")
    public List<FleetMachineDto> getFleet() {
        return pythonProxyService.getFleetStatus();
    }

    @GetMapping("/machine/{id}")
    @Operation(summary = "Get machine detail", description = "Returns full machine health details and the latest ML scores for a single machine.")
    public MachineDetailDto getMachine(@PathVariable("id") String id) {
        return pythonProxyService.getMachineDetail(id);
    }
}