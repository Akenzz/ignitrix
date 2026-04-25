package com.shrihari.ignitrix_backend.websocket;

import com.shrihari.ignitrix_backend.service.WebSocketRelayService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.boot.context.event.ApplicationReadyEvent;

@Slf4j
@Component
@ConditionalOnProperty(name = "python.sensor.stream.enabled", havingValue = "true")
@RequiredArgsConstructor
public class SimulatorWebSocketClient {

    private final WebSocketRelayService webSocketRelayService;

    @Value("${python.sensor.stream.ws:ws://localhost:8000/ws/sensor-stream}")
    private String simulatorWsUrl;

    @EventListener(ApplicationReadyEvent.class)
    public void connect() {
        Thread.ofVirtual().start(this::connectLoop);
    }

    private void connectLoop() {
        while (true) {
            try {
                StandardWebSocketClient client = new StandardWebSocketClient();
                client.execute(new TextWebSocketHandler() {
                    @Override
                    public void afterConnectionEstablished(WebSocketSession session) {
                        log.info("Connected to simulator websocket: {}", simulatorWsUrl);
                    }

                    @Override
                    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
                        webSocketRelayService.processSensorMessage(message.getPayload());
                    }
                }, normalizeSimulatorUrl()).get();
            } catch (Exception ex) {
                log.warn("Simulator websocket disconnected, retrying...", ex);
                try {
                    Thread.sleep(2000);
                } catch (InterruptedException interruptedException) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }
    }

    private String normalizeSimulatorUrl() {
        if (simulatorWsUrl == null || simulatorWsUrl.isBlank()) {
            return "ws://localhost:8000/ws/sensor-stream";
        }
        if (simulatorWsUrl.endsWith("/ws/sensor-stream")) {
            return simulatorWsUrl;
        }
        if (simulatorWsUrl.endsWith("/")) {
            return simulatorWsUrl + "ws/sensor-stream";
        }
        return simulatorWsUrl + "/ws/sensor-stream";
    }
}