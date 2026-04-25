package com.shrihari.ignitrix_backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentRunResponseDto {

    @JsonProperty("agent_type")
    private String agentType;

    @JsonProperty("input_summary")
    private String inputSummary;

    @JsonProperty("reasoning_trace")
    private String reasoningTrace;

    @JsonProperty("actions_taken")
    private String actionsTaken;
}