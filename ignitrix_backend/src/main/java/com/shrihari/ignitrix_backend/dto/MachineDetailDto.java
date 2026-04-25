package com.shrihari.ignitrix_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MachineDetailDto {
    private String machineId;
    private String name;
    private String type;
    private String status;
    private Double healthScore;
    private String toolingType;
    private String location;
    private String lastMaintenance;
    private String activeJobId;
    private String activeJob;
    private Double currentAnomalyScore;
    private String lastSensorTimestamp;
    private Map<String, Object> readings;
    private Map<String, Object> mlScore;
}