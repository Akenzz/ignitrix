package com.shrihari.ignitrix_backend.websocket;

import com.shrihari.ignitrix_backend.service.WebSocketRelayService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.boot.context.event.ApplicationReadyEvent;

@Slf4j
@Component
@RequiredArgsConstructor
public class SimulatorWebSocketClient {

    private final WebSocketRelayService webSocketRelayService;


    @Value("${python.simulator.ws:ws://localhost:8765}")
    private String simulatorWsUrl;

    @Value("${python.sensor.stream.enabled:false}")
    private boolean sensorStreamEnabled;


    @EventListener(ApplicationReadyEvent.class)
    public void connect() {
        if (sensorStreamEnabled) {
            Thread.ofVirtual().start(this::connectLoop);
        } else {
            log.info("Simulator WebSocket client is disabled (python.sensor.stream.enabled=false)");
        }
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
                    Thread.sleep(30000); // 30 seconds for testing, reduce API spam
                } catch (InterruptedException interruptedException) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }
    }

    private String normalizeSimulatorUrl() {
        if (simulatorWsUrl == null || simulatorWsUrl.isBlank()) {
            return "ws://localhost:8765";
        }
        return simulatorWsUrl.trim();
    }
}