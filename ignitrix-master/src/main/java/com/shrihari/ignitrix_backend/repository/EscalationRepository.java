package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.Escalation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EscalationRepository extends JpaRepository<Escalation, Long> {
}