package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, String> {
}