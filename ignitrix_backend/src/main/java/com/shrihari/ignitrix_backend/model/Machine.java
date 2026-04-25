package com.shrihari.ignitrix_backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "machines")
public class Machine {

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "name")
    private String name;

    @Column(name = "type")
    private String type;

    @Column(name = "status")
    private String status;

    @Column(name = "health_score")
    private Double healthScore;

    @Column(name = "tooling_type")
    private String toolingType;

    @Column(name = "location")
    private String location;

    @Column(name = "last_maintenance")
    private String lastMaintenance;

    @Column(name = "active_job_id")
    private String activeJobId;

    @Column(name = "spindle_vibration_rms")
    private Double spindleVibrationRms;

    @Column(name = "motor_torque_current")
    private Double motorTorqueCurrent;

    @Column(name = "spindle_temp")
    private Double spindleTemp;

    @Column(name = "cutting_force_variance")
    private Double cuttingForceVariance;

    @Column(name = "coolant_flow_rate")
    private Double coolantFlowRate;

    @Column(name = "axis_position_error")
    private Double axisPositionError;

    @Column(name = "spindle_speed_deviation")
    private Double spindleSpeedDeviation;

    @Column(name = "power_consumption_delta")
    private Double powerConsumptionDelta;

    @Column(name = "current_anomaly_score")
    private Double currentAnomalyScore;

    @Column(name = "last_sensor_timestamp")
    private String lastSensorTimestamp;
}