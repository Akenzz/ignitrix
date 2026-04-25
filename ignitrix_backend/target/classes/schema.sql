CREATE TABLE IF NOT EXISTS machines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    health_score DOUBLE PRECISION NOT NULL,
    tooling_type TEXT NOT NULL,
    location TEXT NOT NULL,
    last_maintenance TEXT,
    active_job_id TEXT,
    spindle_vibration_rms DOUBLE PRECISION,
    motor_torque_current DOUBLE PRECISION,
    spindle_temp DOUBLE PRECISION,
    cutting_force_variance DOUBLE PRECISION,
    coolant_flow_rate DOUBLE PRECISION,
    axis_position_error DOUBLE PRECISION,
    spindle_speed_deviation DOUBLE PRECISION,
    power_consumption_delta DOUBLE PRECISION,
    current_anomaly_score DOUBLE PRECISION DEFAULT 0.0,
    last_sensor_timestamp TEXT
);

CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    machine_id TEXT,
    product_type TEXT NOT NULL,
    units_total INTEGER NOT NULL,
    units_completed INTEGER NOT NULL,
    status TEXT NOT NULL,
    oem_customer TEXT NOT NULL,
    delivery_deadline TEXT NOT NULL,
    halt_reason TEXT,
    halted_at TEXT,
    tooling_required TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory (
    sku_id TEXT PRIMARY KEY,
    sku_name TEXT NOT NULL,
    qty_on_hand INTEGER NOT NULL,
    unit_cost DOUBLE PRECISION NOT NULL,
    reorder_point INTEGER NOT NULL,
    daily_burn_rate DOUBLE PRECISION NOT NULL,
    category TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    reliability_score DOUBLE PRECISION NOT NULL,
    region TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS supplier_skus (
    supplier_id TEXT NOT NULL,
    sku_id TEXT NOT NULL,
    lead_time_days DOUBLE PRECISION NOT NULL,
    unit_price DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (supplier_id, sku_id)
);

CREATE TABLE IF NOT EXISTS supplier_performance (
    supplier_id TEXT NOT NULL,
    sku_id TEXT NOT NULL,
    on_time_delivery_rate DOUBLE PRECISION NOT NULL,
    defect_rate DOUBLE PRECISION NOT NULL,
    last_reviewed TEXT NOT NULL,
    PRIMARY KEY (supplier_id, sku_id)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    po_number TEXT PRIMARY KEY,
    sku_id TEXT NOT NULL,
    supplier_id TEXT NOT NULL,
    qty INTEGER NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL,
    requires_approval INTEGER NOT NULL,
    expected_delivery TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS maintenance_schedule (
    id BIGSERIAL PRIMARY KEY,
    machine_id TEXT NOT NULL,
    start_time TEXT NOT NULL,
    duration_hrs DOUBLE PRECISION NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL,
    technician_id TEXT
);

CREATE TABLE IF NOT EXISTS escalations (
    id BIGSERIAL PRIMARY KEY,
    machine_id TEXT,
    message TEXT NOT NULL,
    severity TEXT NOT NULL,
    channel TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    supervisor_response TEXT
);

CREATE TABLE IF NOT EXISTS agent_logs (
    id BIGSERIAL PRIMARY KEY,
    agent_type TEXT NOT NULL,
    input_summary TEXT NOT NULL,
    reasoning_trace TEXT NOT NULL,
    actions_taken TEXT NOT NULL,
    created_at TEXT NOT NULL,
    incident_id TEXT
);

CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    machine_id TEXT,
    sku_id TEXT,
    severity TEXT NOT NULL,
    status TEXT NOT NULL,
    financial_impact_inr DOUBLE PRECISION NOT NULL,
    created_at TEXT NOT NULL,
    resolved_at TEXT
);