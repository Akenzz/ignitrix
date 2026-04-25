INSERT INTO machines (
    id, name, type, status, health_score, tooling_type, location, last_maintenance,
    active_job_id, spindle_vibration_rms, motor_torque_current, spindle_temp,
    cutting_force_variance, coolant_flow_rate, axis_position_error,
    spindle_speed_deviation, power_consumption_delta, current_anomaly_score,
    last_sensor_timestamp
) VALUES
('M1', 'CNC Mill A1', 'CNC Mill', 'running', 0.92, 'milling', 'Line A', '2026-04-18T00:00:00Z', 'JOB-437', 2.9, 106.0, 56.0, 0.05, 20.0, 0.003, 1.1, 0.0, 0.08, '2026-04-26T00:00:00Z'),
('M2', 'CNC Lathe B1', 'CNC Lathe', 'running', 0.89, 'turning', 'Line A', '2026-04-14T00:00:00Z', 'JOB-438', 2.9, 106.0, 56.0, 0.05, 20.0, 0.003, 1.1, 0.0, 0.11, '2026-04-26T00:00:00Z'),
('M3', 'Grinding Center C1', 'Grinding', 'running', 0.93, 'grinding', 'Line B', '2026-04-16T00:00:00Z', 'JOB-439', 2.9, 106.0, 56.0, 0.05, 20.0, 0.003, 1.1, 0.0, 0.07, '2026-04-26T00:00:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory (sku_id, sku_name, qty_on_hand, unit_cost, reorder_point, daily_burn_rate, category) VALUES
('SKU-BEARING-7204', 'Angular Contact Bearing 7204', 34, 1800.0, 18, 2.0, 'bearing'),
('SKU-BEARING-6205', 'Deep Groove Bearing 6205', 52, 980.0, 20, 1.4, 'bearing'),
('SKU-CUTTER-12MM', 'Carbide Cutter 12mm', 88, 450.0, 30, 2.2, 'tooling')
ON CONFLICT (sku_id) DO NOTHING;

INSERT INTO suppliers (id, name, contact_phone, reliability_score, region) VALUES
('SUP-01', 'Aarav Components', '+919800000101', 0.96, 'Pune'),
('SUP-02', 'Bharat Precision', '+919800000102', 0.84, 'Chennai'),
('SUP-04', 'Delta Bearings', '+919800000104', 0.89, 'Rajkot'),
('SUP-05', 'Eastern Tooling', '+919800000105', 0.77, 'Coimbatore')
ON CONFLICT (id) DO NOTHING;

INSERT INTO supplier_skus (supplier_id, sku_id, lead_time_days, unit_price) VALUES
('SUP-01', 'SKU-BEARING-7204', 9.0, 1710.0),
('SUP-02', 'SKU-BEARING-7204', 11.0, 1765.0),
('SUP-04', 'SKU-BEARING-7204', 7.0, 1695.0),
('SUP-04', 'SKU-BEARING-6205', 6.0, 930.0),
('SUP-05', 'SKU-CUTTER-12MM', 5.0, 430.0)
ON CONFLICT (supplier_id, sku_id) DO NOTHING;

INSERT INTO incidents (id, type, machine_id, sku_id, severity, status, financial_impact_inr, created_at, resolved_at) VALUES
('INC-1001', 'equipment', 'M1', NULL, 'high', 'open', 210000.0, '2026-04-26T00:00:00Z', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO escalations (id, machine_id, message, severity, channel, status, created_at, resolved_at, supervisor_response) VALUES
(1, 'M1', 'Demo escalation for machine M1', 'high', 'voice', 'pending', '2026-04-26T00:00:00Z', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

SELECT setval('escalations_id_seq', GREATEST((SELECT COALESCE(MAX(id), 0) FROM escalations) + 1, 2), false);