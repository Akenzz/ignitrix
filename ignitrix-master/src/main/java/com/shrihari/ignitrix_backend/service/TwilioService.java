package com.shrihari.ignitrix_backend.service;

import com.twilio.Twilio;
import com.twilio.rest.api.v2010.account.Call;
import com.twilio.type.PhoneNumber;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;

@Slf4j
@Service
@RequiredArgsConstructor
public class TwilioService {

    @Value("${twilio.account.sid:}")
    private String accountSid;

    @Value("${twilio.auth.token:}")
    private String authToken;

    @Value("${twilio.from.number:}")
    private String fromNumber;

    @Value("${twilio.supervisor.number:}")
    private String supervisorNumber;

    @Value("${app.public.url:}")
    private String publicUrl;

    @PostConstruct
    public void init() {
        if (hasTwilioCredentials()) {
            Twilio.init(accountSid, authToken);
        }
    }

    public boolean makeVoiceCall(Long escalationId, String message, String toNumber) {
        if (!hasTwilioCredentials()) {
            log.warn("Twilio credentials are missing; skipping real call for escalation {}", escalationId);
            return false;
        }
        String twimlUrl = buildPublicUrl("/api/twiml/" + escalationId);
        Call.creator(
                new PhoneNumber(toNumber),
                new PhoneNumber(fromNumber),
            twimlUrl
        ).create();
        return true;
    }

    public String generateTwiML(Long escalationId, String message) {
        String actionUrl = buildPublicUrl("/api/supervisor/respond?escalation_id=" + escalationId);
        return """
                <Response>
                    <Say voice="Polly.Raveena">%s</Say>
                    <Gather numDigits="1" action="%s" timeout="30" method="POST">
                        <Say voice="Polly.Raveena">
                            Press 1 to approve the recommended action.
                            Press 2 to reject.
                            Press 3 to be connected to the plant floor manager.
                        </Say>
                    </Gather>
                    <Say>No input received. Escalating to plant manager.</Say>
                </Response>
                """.formatted(escapeXml(message), escapeXml(actionUrl));
    }

    public boolean connectSupervisorToConference(Long escalationId) {
        if (!hasTwilioCredentials() || supervisorNumber == null || supervisorNumber.isBlank()) {
            log.warn("Supervisor number missing; cannot connect escalation {} to conference", escalationId);
            return false;
        }
        String conferenceUrl = buildPublicUrl("/api/twiml/conference/" + escalationId);
        Call.creator(
                new PhoneNumber(supervisorNumber),
                new PhoneNumber(fromNumber),
                conferenceUrl
        ).create();
        return true;
    }

    public String generateConferenceTwiML(Long escalationId) {
        return """
                <Response>
                    <Say voice="Polly.Raveena">Connecting you to the plant floor manager.</Say>
                    <Dial>
                        <Conference>escalation-%s</Conference>
                    </Dial>
                </Response>
                """.formatted(escapeXml(String.valueOf(escalationId)));
    }

    public String generateAckTwiML() {
        return """
                <Response>
                    <Say>Thank you. Action is being taken.</Say>
                </Response>
                """;
    }

    private boolean hasTwilioCredentials() {
        return accountSid != null && !accountSid.isBlank()
                && authToken != null && !authToken.isBlank()
                && fromNumber != null && !fromNumber.isBlank()
                && publicUrl != null && !publicUrl.isBlank();
    }

    private String buildPublicUrl(String path) {
        String base = publicUrl == null ? "" : publicUrl.trim();
        if (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + path;
    }

    private static String escapeXml(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }
}