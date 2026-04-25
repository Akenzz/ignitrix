"""Create and seed the SQLite database for BharatAuto ColdGuard."""

from __future__ import annotations

import sqlite3
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.shared import database_path, execute_many, execute_write, utc_now_iso


def schema_sql() -> str:
    """Return the SQL schema used by the demo database."""

    return """
    CREATE TABLE IF NOT EXISTS machines (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        health_score REAL NOT NULL,
        tooling_type TEXT NOT NULL,
        location TEXT NOT NULL,
        last_maintenance TEXT,
        active_job_id TEXT,
        spindle_vibration_rms REAL,
        motor_torque_current REAL,
        spindle_temp REAL,
        cutting_force_variance REAL,
        coolant_flow_rate REAL,
        axis_position_error REAL,
        spindle_speed_deviation REAL,
        power_consumption_delta REAL,
        current_anomaly_score REAL DEFAULT 0.0,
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
        unit_cost REAL NOT NULL,
        reorder_point INTEGER NOT NULL,
        daily_burn_rate REAL NOT NULL,
        category TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        contact_phone TEXT NOT NULL,
        reliability_score REAL NOT NULL,
        region TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS supplier_skus (
        supplier_id TEXT NOT NULL,
        sku_id TEXT NOT NULL,
        lead_time_days REAL NOT NULL,
        unit_price REAL NOT NULL,
        PRIMARY KEY (supplier_id, sku_id)
    );

    CREATE TABLE IF NOT EXISTS supplier_performance (
        supplier_id TEXT NOT NULL,
        sku_id TEXT NOT NULL,
        on_time_delivery_rate REAL NOT NULL,
        defect_rate REAL NOT NULL,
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
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        machine_id TEXT NOT NULL,
        start_time TEXT NOT NULL,
        duration_hrs REAL NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL,
        technician_id TEXT
    );

    CREATE TABLE IF NOT EXISTS escalations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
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
        id INTEGER PRIMARY KEY AUTOINCREMENT,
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
        financial_impact_inr REAL NOT NULL,
        created_at TEXT NOT NULL,
        resolved_at TEXT
    );
    """


def seed_machines() -> list[tuple]:
    """Return the machine seed rows for the demo plant."""

    now = datetime.now(timezone.utc)
    machine_specs = [
        ("M1", "CNC Mill A1", "CNC Mill", "running", 0.92, "milling", "Line A", now - timedelta(days=8), "JOB-437"),
        ("M2", "CNC Lathe B1", "CNC Lathe", "running", 0.89, "turning", "Line A", now - timedelta(days=12), "JOB-438"),
        ("M3", "Grinding Center C1", "Grinding", "running", 0.93, "grinding", "Line B", now - timedelta(days=10), "JOB-439"),
        ("M4", "CNC Mill A2", "CNC Mill", "running", 0.90, "milling", "Line B", now - timedelta(days=7), "JOB-440"),
        ("M5", "CNC Lathe B2", "CNC Lathe", "running", 0.87, "turning", "Line C", now - timedelta(days=11), "JOB-443"),
        ("M6", "Grinding Center C2", "Grinding", "running", 0.86, "grinding", "Line C", now - timedelta(days=9), "JOB-442"),
        ("M7", "CNC Mill A3", "CNC Mill", "running", 0.95, "milling", "Line D", now - timedelta(days=6), "JOB-441"),
        ("M8", "CNC Lathe B3", "CNC Lathe", "running", 0.91, "turning", "Line D", now - timedelta(days=5), "JOB-444"),
        ("M9", "CNC Mill A4", "CNC Mill", "idle", 0.90, "milling", "Line E", now - timedelta(days=4), None),
        ("M10", "CNC Lathe B4", "CNC Lathe", "idle", 0.88, "turning", "Line E", now - timedelta(days=6), None),
        ("M11", "Grinding Center C3", "Grinding", "idle", 0.89, "grinding", "Line F", now - timedelta(days=3), None),
        ("M12", "CNC Mill A5", "CNC Mill", "idle", 0.91, "milling", "Line F", now - timedelta(days=8), None),
    ]

    sensor_baseline = (2.9, 106.0, 56.0, 0.05, 20.0, 0.003, 1.1, 0.0)
    rows = []
    for machine_id, name, machine_type, status, health_score, tooling_type, location, last_maintenance, active_job_id in machine_specs:
        rows.append(
            (
                machine_id,
                name,
                machine_type,
                status,
                health_score,
                tooling_type,
                location,
                last_maintenance.isoformat(),
                active_job_id,
                *sensor_baseline,
                max(0.0, 1.0 - health_score),
                utc_now_iso(),
            )
        )
    return rows


def seed_jobs() -> list[tuple]:
    """Return the active production jobs used by the demo."""

    now = datetime.now(timezone.utc)
    jobs = [
        ("JOB-437", "M1", "Brake Rotor", 1200, 280, "running", "Maruti", now + timedelta(hours=6), None, None, "milling"),
        ("JOB-438", "M2", "Transmission Shaft", 950, 310, "running", "Mahindra", now + timedelta(hours=8), None, None, "turning"),
        ("JOB-439", "M3", "Bearing Seat", 760, 220, "running", "Maruti", now + timedelta(hours=10), None, None, "grinding"),
        ("JOB-440", "M4", "Valve Body", 1100, 540, "running", "Mahindra", now + timedelta(hours=7), None, None, "milling"),
        ("JOB-441", "M7", "Piston Housing", 1800, 620, "running", "Maruti", now + timedelta(hours=9), None, None, "milling"),
        ("JOB-442", "M6", "Pump Shaft", 800, 240, "running", "Mahindra", now + timedelta(hours=11), None, None, "grinding"),
        ("JOB-443", "M5", "Gear Blank", 1400, 410, "running", "Maruti", now + timedelta(hours=5), None, None, "turning"),
        ("JOB-444", "M8", "Hub Assembly", 1000, 500, "running", "Mahindra", now + timedelta(hours=12), None, None, "turning"),
    ]
    return [
        (
            job_id,
            machine_id,
            product_type,
            units_total,
            units_completed,
            status,
            oem_customer,
            delivery_deadline.isoformat(),
            halt_reason,
            halted_at,
            tooling_required,
        )
        for job_id, machine_id, product_type, units_total, units_completed, status, oem_customer, delivery_deadline, halt_reason, halted_at, tooling_required in jobs
    ]


def seed_inventory() -> list[tuple]:
    """Return the inventory rows, including the demo bearing SKU."""

    items = [
        ("SKU-BEARING-7204", "Angular Contact Bearing 7204", 34, 1800.0, 18, 2.0, "bearing"),
        ("SKU-BEARING-6205", "Deep Groove Bearing 6205", 52, 980.0, 20, 1.4, "bearing"),
        ("SKU-CUTTER-12MM", "Carbide Cutter 12mm", 88, 450.0, 30, 2.2, "tooling"),
        ("SKU-CUTTER-16MM", "Carbide Cutter 16mm", 72, 560.0, 28, 2.1, "tooling"),
        ("SKU-COOLANT-A", "Synthetic Coolant A", 420, 120.0, 120, 8.0, "consumable"),
        ("SKU-COOLANT-B", "Synthetic Coolant B", 380, 135.0, 110, 7.5, "consumable"),
        ("SKU-BILLET-AL-01", "Aluminum Billet 50mm", 260, 2100.0, 90, 3.5, "raw_material"),
        ("SKU-BILLET-STEEL-02", "Steel Billet 60mm", 190, 2600.0, 70, 3.2, "raw_material"),
        ("SKU-INsert-P25", "Insert P25", 140, 85.0, 40, 9.0, "tooling"),
        ("SKU-INsert-M35", "Insert M35", 130, 92.0, 35, 8.0, "tooling"),
        ("SKU-CLAMP-A", "Fixture Clamp A", 64, 340.0, 18, 1.0, "fixture"),
        ("SKU-CLAMP-B", "Fixture Clamp B", 52, 390.0, 16, 0.8, "fixture"),
        ("SKU-LUBE-1", "Machine Lube 1L", 480, 65.0, 140, 10.0, "consumable"),
        ("SKU-LUBE-5", "Machine Lube 5L", 210, 240.0, 60, 4.0, "consumable"),
        ("SKU-SEAL-01", "Seal Kit 01", 92, 155.0, 24, 1.7, "spare_part"),
        ("SKU-SEAL-02", "Seal Kit 02", 88, 165.0, 22, 1.6, "spare_part"),
        ("SKU-MOTOR-DRV", "Spindle Motor Drive", 12, 7800.0, 4, 0.2, "spare_part"),
        ("SKU-SENSOR-PROBE", "Alignment Sensor Probe", 26, 2600.0, 8, 0.5, "spare_part"),
        ("SKU-COUPLING-01", "Drive Coupling", 38, 920.0, 12, 0.9, "spare_part"),
        ("SKU-COUPLING-02", "High Torque Coupling", 22, 1250.0, 10, 0.7, "spare_part"),
        ("SKU-GASKET-01", "Industrial Gasket", 260, 48.0, 70, 5.5, "consumable"),
        ("SKU-GASKET-02", "High Heat Gasket", 210, 72.0, 60, 4.8, "consumable"),
        ("SKU-PAD-01", "Vibration Pad", 80, 180.0, 24, 1.2, "spare_part"),
        ("SKU-PAD-02", "Anti-Vibration Pad", 74, 220.0, 22, 1.0, "spare_part"),
        ("SKU-FLUID-01", "Hydraulic Fluid", 340, 95.0, 100, 6.5, "consumable"),
        ("SKU-FLUID-02", "Coolant Additive", 180, 110.0, 48, 2.6, "consumable"),
        ("SKU-FILTER-01", "Air Filter", 118, 140.0, 30, 1.5, "spare_part"),
        ("SKU-FILTER-02", "Oil Filter", 126, 150.0, 32, 1.4, "spare_part"),
        ("SKU-BOLT-01", "High Strength Bolt", 1500, 9.0, 240, 30.0, "fastener"),
        ("SKU-BOLT-02", "Precision Bolt", 1300, 11.0, 220, 28.0, "fastener"),
        ("SKU-NUT-01", "Lock Nut", 1500, 7.0, 240, 30.0, "fastener"),
        ("SKU-NUT-02", "Precision Nut", 1420, 8.0, 220, 28.0, "fastener"),
        ("SKU-WASHER-01", "Hardened Washer", 1800, 3.5, 300, 36.0, "fastener"),
        ("SKU-WASHER-02", "Precision Washer", 1720, 4.0, 280, 34.0, "fastener"),
        ("SKU-RAIL-01", "Linear Guide Rail", 24, 4200.0, 8, 0.3, "spare_part"),
        ("SKU-RAIL-02", "Guide Block", 28, 3100.0, 8, 0.3, "spare_part"),
        ("SKU-SCRAP-BIN", "Scrap Bin", 18, 850.0, 6, 0.2, "equipment"),
        ("SKU-PACK-01", "Packaging Film", 220, 26.0, 70, 4.5, "consumable"),
        ("SKU-PACK-02", "Packaging Strap", 280, 18.0, 90, 5.0, "consumable"),
        ("SKU-MARK-01", "Marking Ink", 140, 72.0, 40, 1.9, "consumable"),
        ("SKU-MARK-02", "Serial Plate", 160, 84.0, 45, 1.8, "consumable"),
        ("SKU-BUSH-01", "Bronze Bush", 46, 520.0, 14, 0.9, "spare_part"),
        ("SKU-BUSH-02", "Steel Bush", 42, 610.0, 12, 0.8, "spare_part"),
    ]
    return items


def seed_suppliers() -> list[tuple]:
    """Return the supplier seed rows."""

    return [
        ("SUP-01", "Aarav Components", "+919800000101", 0.96, "Pune"),
        ("SUP-02", "Bharat Precision", "+919800000102", 0.84, "Chennai"),
        ("SUP-03", "ColdForge Industrial", "+919800000103", 0.71, "Bengaluru"),
        ("SUP-04", "Delta Bearings", "+919800000104", 0.89, "Rajkot"),
        ("SUP-05", "Eastern Tooling", "+919800000105", 0.77, "Coimbatore"),
        ("SUP-06", "Fusion Logistics", "+919800000106", 0.68, "Delhi NCR"),
    ]


def seed_supplier_skus() -> list[tuple]:
    """Return supplier-to-SKU availability data."""

    return [
        ("SUP-01", "SKU-BEARING-7204", 9.0, 1710.0),
        ("SUP-02", "SKU-BEARING-7204", 11.0, 1765.0),
        ("SUP-04", "SKU-BEARING-7204", 7.0, 1695.0),
        ("SUP-04", "SKU-BEARING-6205", 6.0, 930.0),
        ("SUP-02", "SKU-BILLET-STEEL-02", 12.0, 2520.0),
        ("SUP-03", "SKU-BILLET-AL-01", 10.0, 2030.0),
        ("SUP-05", "SKU-CUTTER-12MM", 5.0, 430.0),
        ("SUP-05", "SKU-CUTTER-16MM", 5.0, 540.0),
        ("SUP-01", "SKU-COOLANT-A", 4.0, 112.0),
        ("SUP-06", "SKU-FILTER-01", 8.0, 132.0),
    ]


def seed_supplier_performance() -> list[tuple]:
    """Return supplier performance rows used by the ETA tool."""

    now = utc_now_iso()
    return [
        ("SUP-01", "SKU-BEARING-7204", 0.96, 0.01, now),
        ("SUP-02", "SKU-BEARING-7204", 0.88, 0.02, now),
        ("SUP-04", "SKU-BEARING-7204", 0.93, 0.01, now),
        ("SUP-04", "SKU-BEARING-6205", 0.92, 0.015, now),
        ("SUP-05", "SKU-CUTTER-12MM", 0.85, 0.025, now),
        ("SUP-01", "SKU-COOLANT-A", 0.97, 0.01, now),
    ]


def seed_incidents() -> list[tuple]:
    """Return a short resolved incident history for demo reporting."""

    now = datetime.now(timezone.utc)
    return [
        ("INC-1001", "equipment", "M3", None, "resolved", "resolved", 210000.0, (now - timedelta(days=14)).isoformat(), (now - timedelta(days=14, hours=-2)).isoformat()),
        ("INC-1002", "production", "M5", None, "resolved", "resolved", 180000.0, (now - timedelta(days=8)).isoformat(), (now - timedelta(days=8, hours=-1)).isoformat()),
        ("INC-1003", "supplychain", None, "SKU-BEARING-7204", "resolved", "resolved", 320000.0, (now - timedelta(days=4)).isoformat(), (now - timedelta(days=4, hours=-3)).isoformat()),
    ]


def seed_agent_logs() -> list[tuple]:
    """Return a few demo agent trace rows linked to the seeded incidents."""

    now = utc_now_iso()
    return [
        ("maintenance", "M3 vibration spike", "Inspected readings, confirmed grinder wear, scheduled intervention.", '["get_machine_status", "schedule_maintenance"]', now, "INC-1001"),
        ("production", "M5 quality drift", "Observed scrap risk, halted job to protect customer SLA.", '["get_machine_status", "halt_production_job"]', now, "INC-1002"),
        ("supplychain", "Bearing shortage", "Checked lead times and issued emergency reorder.", '["get_inventory_level", "get_supplier_eta", "trigger_reorder"]', now, "INC-1003"),
    ]


def main() -> None:
    """Create the database, apply the schema, and seed all demo tables."""

    db_file = database_path()
    db_file.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(db_file) as conn:
        conn.row_factory = sqlite3.Row
        conn.executescript(schema_sql())
        conn.commit()

    execute_write("DELETE FROM supplier_performance")
    execute_write("DELETE FROM supplier_skus")
    execute_write("DELETE FROM purchase_orders")
    execute_write("DELETE FROM maintenance_schedule")
    execute_write("DELETE FROM escalations")
    execute_write("DELETE FROM agent_logs")
    execute_write("DELETE FROM incidents")
    execute_write("DELETE FROM jobs")
    execute_write("DELETE FROM inventory")
    execute_write("DELETE FROM suppliers")
    execute_write("DELETE FROM machines")

    execute_many(
        """
        INSERT INTO machines (
            id, name, type, status, health_score, tooling_type, location, last_maintenance,
            active_job_id, spindle_vibration_rms, motor_torque_current, spindle_temp,
            cutting_force_variance, coolant_flow_rate, axis_position_error,
            spindle_speed_deviation, power_consumption_delta, current_anomaly_score,
            last_sensor_timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_machines(),
    )
    execute_many(
        """
        INSERT INTO jobs (
            id, machine_id, product_type, units_total, units_completed, status, oem_customer,
            delivery_deadline, halt_reason, halted_at, tooling_required
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_jobs(),
    )
    execute_many(
        """
        INSERT INTO inventory (
            sku_id, sku_name, qty_on_hand, unit_cost, reorder_point, daily_burn_rate, category
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        seed_inventory(),
    )
    execute_many(
        "INSERT INTO suppliers (id, name, contact_phone, reliability_score, region) VALUES (?, ?, ?, ?, ?)",
        seed_suppliers(),
    )
    execute_many(
        "INSERT INTO supplier_skus (supplier_id, sku_id, lead_time_days, unit_price) VALUES (?, ?, ?, ?)",
        seed_supplier_skus(),
    )
    execute_many(
        """
        INSERT INTO supplier_performance (supplier_id, sku_id, on_time_delivery_rate, defect_rate, last_reviewed)
        VALUES (?, ?, ?, ?, ?)
        """,
        seed_supplier_performance(),
    )
    execute_many(
        """
        INSERT INTO incidents (id, type, machine_id, sku_id, severity, status, financial_impact_inr, created_at, resolved_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_incidents(),
    )
    execute_many(
        """
        INSERT INTO agent_logs (agent_type, input_summary, reasoning_trace, actions_taken, created_at, incident_id)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        seed_agent_logs(),
    )

    print(f"Initialized database at {db_file}")


if __name__ == "__main__":
    main()
