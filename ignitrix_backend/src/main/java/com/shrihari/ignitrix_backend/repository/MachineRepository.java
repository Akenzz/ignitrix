package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.Machine;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MachineRepository extends JpaRepository<Machine, String> {
    List<Machine> findAllByOrderByIdAsc();
}