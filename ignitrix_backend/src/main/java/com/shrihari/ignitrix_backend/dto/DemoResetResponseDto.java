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
public class DemoResetResponseDto {

    private String status;

    @JsonProperty("machines_reset")
    private Integer machinesReset;

    @JsonProperty("incidents_resolved")
    private Integer incidentsResolved;
}