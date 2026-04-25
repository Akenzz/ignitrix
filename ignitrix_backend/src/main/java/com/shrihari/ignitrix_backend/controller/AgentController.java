package com.shrihari.ignitrix_backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shrihari.ignitrix_backend.dto.AgentRunRequestDto;
import com.shrihari.ignitrix_backend.dto.AgentRunResponseDto;
import com.shrihari.ignitrix_backend.service.DatabaseService;
import com.shrihari.ignitrix_backend.service.PythonProxyService;
import com.shrihari.ignitrix_backend.websocket.FrontendWebSocketHandler;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/agent")
@Tag(name = "Agent", description = "Python agent proxy and log persistence endpoints")
public class AgentController {

    private final PythonProxyService pythonProxyService;
    private final DatabaseService databaseService;
    private final FrontendWebSocketHandler frontendWebSocketHandler;
    private final ObjectMapper objectMapper;

    @PostMapping("/run")
    @Operation(summary = "Run an AI agent", description = "Forwards the request to Python, persists the agent log, and broadcasts the action to frontend clients.")
    public AgentRunResponseDto runAgent(@RequestBody AgentRunRequestDto request) {
        AgentRunResponseDto response = pythonProxyService.runAgent(request);
        String inputSummary = summarizeParams(request.getParams());
        databaseService.saveAgentLog(
                request.getAgentType(),
                inputSummary,
                response.getReasoningTrace(),
                response.getActionsTaken()
        );
        frontendWebSocketHandler.broadcast(asJson(Map.of(
                "type", "AGENT_ACTION",
                "agent_type", response.getAgentType(),
                "reasoning_trace", response.getReasoningTrace(),
                "actions", response.getActionsTaken()
        )));
        return response;
    }

    private String summarizeParams(Map<String, Object> params) {
        try {
            return objectMapper.writeValueAsString(params == null ? Map.of() : params);
        } catch (Exception ex) {
            return String.valueOf(params);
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