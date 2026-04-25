package com.shrihari.ignitrix_backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shrihari.ignitrix_backend.dto.EscalateRequestDto;
import com.shrihari.ignitrix_backend.dto.EscalateResponseDto;
import com.shrihari.ignitrix_backend.dto.EscalationStatusResponseDto;
import com.shrihari.ignitrix_backend.model.Escalation;
import com.shrihari.ignitrix_backend.service.DatabaseService;
import com.shrihari.ignitrix_backend.service.TwilioService;
import com.shrihari.ignitrix_backend.websocket.FrontendWebSocketHandler;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
@Tag(name = "Escalation", description = "Escalation creation, supervisor response, and Twilio callback endpoints")
public class EscalationController {

    private final DatabaseService databaseService;
    private final TwilioService twilioService;
    private final FrontendWebSocketHandler frontendWebSocketHandler;
    private final ObjectMapper objectMapper;

    @PostMapping("/escalate")
    @Operation(summary = "Create escalation", description = "Creates an escalation record, optionally places a Twilio call, and broadcasts the event to connected clients.")
    public EscalateResponseDto escalate(@RequestBody EscalateRequestDto request) {
        String severity = calculateSeverity(request.getFinancialImpactInr());
        Escalation escalation = databaseService.saveEscalation(
                request.getMessage(),
                severity,
                request.getChannel(),
                request.getIncidentId()
        );
        boolean callPlaced = twilioService.makeVoiceCall(
                escalation.getId(),
                request.getMessage(),
                request.getSupervisorPhone()
        );
        frontendWebSocketHandler.broadcast(asJson(Map.of(
                "type", "ESCALATION_PLACED",
                "escalation_id", escalation.getId(),
                "message", request.getMessage(),
                "financial_impact", request.getFinancialImpactInr()
        )));
        return EscalateResponseDto.builder()
                .escalationId(escalation.getId())
                .callPlaced(callPlaced)
                .build();
    }

    @PostMapping(value = "/supervisor/respond", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    @Operation(summary = "Handle supervisor response", description = "Receives Twilio form callback digits and updates the escalation state.")
    public String supervisorRespond(
            @RequestParam(value = "escalation_id", required = false) Long escalationId,
            @RequestParam(value = "CallSid", required = false) String callSid,
            @RequestParam(value = "Digits", required = false) String digits
    ) {
        if (escalationId != null && digits != null) {
            Escalation escalation = databaseService.updateEscalationResponse(escalationId, digits);
            frontendWebSocketHandler.broadcast(asJson(Map.of(
                    "type", "SUPERVISOR_RESPONSE",
                    "escalation_id", escalation.getId(),
                    "response", digits,
                    "actions_executing", escalation.getStatus()
            )));
            if ("3".equals(digits.trim())) {
                twilioService.connectSupervisorToConference(escalationId);
                return twilioService.generateConferenceTwiML(escalationId);
            }
            return twilioService.generateAckTwiML();
        }
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response><Say>No escalation context received.</Say></Response>";
    }

    @GetMapping("/escalation/{id}/status")
    @Operation(summary = "Get escalation status", description = "Returns the current escalation state and response timestamp.")
    public EscalationStatusResponseDto getStatus(@PathVariable("id") Long id) {
        try {
            Escalation escalation = databaseService.getEscalation(id);
            return EscalationStatusResponseDto.builder()
                    .escalationId(escalation.getId())
                    .status(escalation.getStatus())
                    .responseAt(escalation.getResolvedAt())
                    .build();
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage(), ex);
        }
    }

    @GetMapping(value = "/twiml/{escalationId}", produces = MediaType.APPLICATION_XML_VALUE)
    @Operation(summary = "Get TwiML response", description = "Returns the TwiML document used by Twilio for escalation calls.")
    public String twiml(@PathVariable("escalationId") Long escalationId) {
        try {
            Escalation escalation = databaseService.getEscalation(escalationId);
            return twilioService.generateTwiML(escalationId, escalation.getMessage());
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage(), ex);
        }
    }

    @GetMapping(value = "/twiml/conference/{escalationId}", produces = MediaType.APPLICATION_XML_VALUE)
    @Operation(summary = "Get conference TwiML", description = "Returns the TwiML used to join an escalation conference call.")
    public String conferenceTwiml(@PathVariable("escalationId") Long escalationId) {
        try {
            databaseService.getEscalation(escalationId);
            return twilioService.generateConferenceTwiML(escalationId);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage(), ex);
        }
    }

    private static String calculateSeverity(Double financialImpactInr) {
        if (financialImpactInr == null) {
            return "medium";
        }
        if (financialImpactInr >= 500000) {
            return "critical";
        }
        if (financialImpactInr >= 200000) {
            return "high";
        }
        return "medium";
    }

    private String asJson(Object payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            return "{}";
        }
    }
}