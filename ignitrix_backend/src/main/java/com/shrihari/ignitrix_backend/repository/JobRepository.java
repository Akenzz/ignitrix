package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.Job;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRepository extends JpaRepository<Job, String> {
}