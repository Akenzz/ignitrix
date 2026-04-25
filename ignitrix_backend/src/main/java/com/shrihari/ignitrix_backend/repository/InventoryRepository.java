package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.Inventory;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryRepository extends JpaRepository<Inventory, String> {
}