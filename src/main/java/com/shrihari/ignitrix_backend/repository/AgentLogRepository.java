package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.AgentLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AgentLogRepository extends JpaRepository<AgentLog, Long> {
}