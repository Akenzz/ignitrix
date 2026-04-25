package com.shrihari.ignitrix_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FleetMachineDto {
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
    private Double spindleVibrationRms;
    private Double motorTorqueCurrent;
    private Double spindleTemp;
    private Double cuttingForceVariance;
    private Double coolantFlowRate;
    private Double axisPositionError;
    private Double spindleSpeedDeviation;
    private Double powerConsumptionDelta;
}