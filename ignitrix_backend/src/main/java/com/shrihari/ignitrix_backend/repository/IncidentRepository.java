package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.Incident;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentRepository extends JpaRepository<Incident, String> {
    List<Incident> findTop50ByStatusOrderByCreatedAtDesc(String status);

    List<Incident> findTop50ByOrderByCreatedAtDesc();
}