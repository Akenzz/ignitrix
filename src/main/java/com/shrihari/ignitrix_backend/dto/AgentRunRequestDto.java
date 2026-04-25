package com.shrihari.ignitrix_backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentRunRequestDto {

    @JsonAlias("agent_type")
    private String agentType;

    private Map<String, Object> params;
}