package com.shrihari.ignitrix_backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SwaggerConfig {

    @Bean
    public OpenAPI openAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Ignitrix Backend API")
                        .description("""
                                Ignitrix is a smart manufacturing backend supporting:
                                - Fleet monitoring and machine health views
                                - Inventory tracking and reorder workflows
                                - Escalation handling with Twilio voice call support
                                - Python AI/ML integration for live machine intelligence
                                """)
                        .version("1.0.0")
                        .contact(new Contact()
                                .name("Shrihari Deshpande")
                                .email("shriharideshpande901.com")))
                .components(new Components());
    }
}