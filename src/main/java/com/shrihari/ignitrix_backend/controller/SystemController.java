package com.shrihari.ignitrix_backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shrihari.ignitrix_backend.dto.DemoResetResponseDto;
import com.shrihari.ignitrix_backend.dto.HealthStatusResponseDto;
import com.shrihari.ignitrix_backend.service.DatabaseService;
import com.shrihari.ignitrix_backend.service.PythonProxyService;
import com.shrihari.ignitrix_backend.websocket.FrontendWebSocketHandler;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
@Tag(name = "System", description = "Health and demo reset endpoints")
public class SystemController {

    private final PythonProxyService pythonProxyService;
    private final DatabaseService databaseService;
    private final FrontendWebSocketHandler frontendWebSocketHandler;
    private final ObjectMapper objectMapper;

    @Value("${python.simulator.ws:ws://localhost:8765}")
    private String simulatorWsUrl;

    @GetMapping("/health")
    @Operation(summary = "Get health status", description = "Returns Java, Python, and simulator availability for quick smoke checks.")
    public HealthStatusResponseDto health() {
        return HealthStatusResponseDto.builder()
                .java("ok")
                .python(pythonProxyService.isPythonHealthy() ? "ok" : "down")
                .simulator(isWebSocketReachable(simulatorWsUrl) ? "ok" : "down")
                .build();
    }

    @PostMapping("/demo/reset")
    @Operation(summary = "Reset demo state", description = "Resets machine scores and resolves open incidents so the system is ready for another demo run.")
    public DemoResetResponseDto resetDemo() {
        DemoResetResponseDto response = databaseService.resetDemoState();
        frontendWebSocketHandler.broadcast(asJson(Map.of(
                "type", "DEMO_RESET",
                "status", response.getStatus(),
                "machines_reset", response.getMachinesReset(),
                "incidents_resolved", response.getIncidentsResolved()
        )));
        return response;
    }

    private boolean isWebSocketReachable(String wsUrl) {
        try {
            URI uri = URI.create(wsUrl);
            int port = uri.getPort();
            if (port < 0) {
                port = "wss".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
            }
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress(uri.getHost(), port), 1500);
                return true;
            }
        } catch (Exception ex) {
            return false;
        }
    }

    private String asJson(Object payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            return "{}";
        }
    }
}