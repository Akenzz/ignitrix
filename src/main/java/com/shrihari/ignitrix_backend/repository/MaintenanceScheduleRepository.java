package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.MaintenanceSchedule;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceScheduleRepository extends JpaRepository<MaintenanceSchedule, Long> {
}