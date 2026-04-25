package com.shrihari.ignitrix_backend.config;

import com.shrihari.ignitrix_backend.websocket.FrontendWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketConfigurer {

    private final FrontendWebSocketHandler frontendWebSocketHandler;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(frontendWebSocketHandler, "/ws")
            .setAllowedOriginPatterns("http://localhost:3000", "*");
        registry.addHandler(frontendWebSocketHandler, "/ws-sockjs")
            .setAllowedOriginPatterns("http://localhost:3000", "*")
            .withSockJS();
    }
}