package com.shrihari.ignitrix_backend.repository;

import com.shrihari.ignitrix_backend.model.PurchaseOrder;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, String> {
}