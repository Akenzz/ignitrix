package com.shrihari.ignitrix_backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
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
@Table(name = "agent_logs")
public class AgentLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "agent_type")
    private String agentType;

    @Column(name = "input_summary")
    private String inputSummary;

    @Column(name = "reasoning_trace")
    private String reasoningTrace;

    @Column(name = "actions_taken")
    private String actionsTaken;

    @Column(name = "created_at")
    private String createdAt;

    @Column(name = "incident_id")
    private String incidentId;
}