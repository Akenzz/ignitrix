"""Generate the synthetic datasets used to train the BharatAuto models."""

from __future__ import annotations

import sys
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.shared import EQUIPMENT_FEATURES, MACHINE_IDS, SKU_IDS, data_path


RNG = np.random.default_rng(42)


def _clip(values: np.ndarray, low: float, high: float) -> np.ndarray:
    """Clip an array to the requested numeric range."""

    return np.clip(values, low, high)


def _generate_machine_series(machine_id: str, row_count: int, start_time: datetime) -> pd.DataFrame:
    """Create one machine's gradual degradation profile with noise."""

    timestamps = pd.date_range(start=start_time, periods=row_count, freq="5s")
    anomaly_start = int(row_count * 0.85)
    anomaly_progress = np.zeros(row_count, dtype=float)
    if row_count - anomaly_start > 0:
        ramp = np.linspace(0.0, 1.0, row_count - anomaly_start)
        anomaly_progress[anomaly_start:] = ramp**1.7

    normal_variation = RNG.normal(0.0, 0.12, size=row_count)
    vibration = _clip(2.9 + normal_variation + anomaly_progress * 5.1, 2.1, 8.0)
    torque = _clip(106 + RNG.normal(0.0, 2.0, size=row_count) + anomaly_progress * 53.0, 90, 160)
    temperature = _clip(56 + RNG.normal(0.0, 1.5, size=row_count) + anomaly_progress * 37.0, 44, 95)
    force_variance = _clip(0.05 + RNG.normal(0.0, 0.004, size=row_count) + anomaly_progress * 0.18, 0.02, 0.25)
    coolant = _clip(20 + RNG.normal(0.0, 0.35, size=row_count) - anomaly_progress * 12.0, 8, 22)
    axis_error = _clip(0.003 + RNG.normal(0.0, 0.0004, size=row_count) + anomaly_progress * 0.037, 0.001, 0.04)
    speed_deviation = _clip(1.1 + RNG.normal(0.0, 0.12, size=row_count) + anomaly_progress * 13.5, 0.5, 15)
    power_delta = _clip(RNG.normal(0.0, 1.2, size=row_count) + anomaly_progress * 40.0, -5, 40)

    frame = pd.DataFrame(
        {
            "machine_id": machine_id,
            "timestamp": timestamps,
            "spindle_vibration_rms": vibration,
            "motor_torque_current": torque,
            "spindle_temp": temperature,
            "cutting_force_variance": force_variance,
            "coolant_flow_rate": coolant,
            "axis_position_error": axis_error,
            "spindle_speed_deviation": speed_deviation,
            "power_consumption_delta": power_delta,
            "failure_label": (np.arange(row_count) >= anomaly_start).astype(int),
        }
    )
    return frame


def build_equipment_dataset() -> pd.DataFrame:
    """Assemble the 5,000-row equipment sensor dataset."""

    row_count = 5000
    base_rows = row_count // len(MACHINE_IDS)
    remainder = row_count % len(MACHINE_IDS)
    frames: list[pd.DataFrame] = []
    cursor = datetime(2026, 4, 1, 6, 0, 0)

    for index, machine_id in enumerate(MACHINE_IDS):
        machine_rows = base_rows + (1 if index < remainder else 0)
        frames.append(_generate_machine_series(machine_id, machine_rows, cursor))
        cursor += timedelta(seconds=machine_rows * 5)

    equipment = pd.concat(frames, ignore_index=True)
    equipment["timestamp"] = pd.to_datetime(equipment["timestamp"])
    return equipment.loc[:, ["machine_id", "timestamp", *EQUIPMENT_FEATURES, "failure_label"]]


def _estimate_health_score(sensor_row: pd.Series) -> float:
    """Convert a sensor row into a pseudo health score between 0 and 1."""

    severity = (
        max(0.0, sensor_row.spindle_vibration_rms - 3.0) / 5.0
        + max(0.0, sensor_row.motor_torque_current - 110.0) / 55.0
        + max(0.0, sensor_row.spindle_temp - 60.0) / 35.0
        + max(0.0, sensor_row.cutting_force_variance - 0.06) / 0.19
        + max(0.0, 20.0 - sensor_row.coolant_flow_rate) / 12.0
        + max(0.0, sensor_row.axis_position_error - 0.004) / 0.036
        + max(0.0, sensor_row.spindle_speed_deviation - 2.0) / 13.0
        + max(0.0, sensor_row.power_consumption_delta) / 40.0
    )
    return float(np.clip(1.0 - severity / 8.0, 0.05, 0.99))


def build_production_dataset(equipment: pd.DataFrame) -> pd.DataFrame:
    """Assemble the 2,000-row production batch dataset."""

    row_count = 2000
    sample = equipment.sample(row_count, replace=True, random_state=42).reset_index(drop=True)
    health_scores = sample.apply(_estimate_health_score, axis=1)

    operator_shift_hours = RNG.integers(1, 13, size=row_count)
    material_grade_match = RNG.choice([0, 1], size=row_count, p=[0.22, 0.78])
    tool_age_cycles = RNG.integers(0, 501, size=row_count)
    setup_deviation = _clip(RNG.normal(0.08, 0.06, size=row_count), 0.001, 0.5)
    last_batch_reject_rate = _clip(RNG.beta(2.0, 10.0, size=row_count) * 0.3, 0.0, 0.25)
    ambient_temp = _clip(RNG.normal(30.0, 3.5, size=row_count), 22, 38)
    job_complexity_score = RNG.integers(1, 11, size=row_count)

    failure_risk = (
        (tool_age_cycles / 500.0) * 1.4
        + (1.0 - health_scores.to_numpy()) * 2.0
        + (operator_shift_hours > 8).astype(float) * 0.55
        + (1 - material_grade_match) * 0.85
        + setup_deviation * 0.9
        + last_batch_reject_rate * 1.6
        + (ambient_temp - 22.0) / 16.0 * 0.4
        + (job_complexity_score - 1) / 9.0 * 0.35
    )
    failure_probability = 1.0 / (1.0 + np.exp(-(failure_risk - 2.1)))
    batch_failure = (RNG.random(row_count) < failure_probability).astype(int)

    frame = pd.DataFrame(
        {
            "job_id": [f"JOB-{400 + i:03d}" for i in range(row_count)],
            "machine_id": RNG.choice(MACHINE_IDS, size=row_count),
            "machine_health_score": health_scores.round(4),
            "operator_shift_hours": operator_shift_hours,
            "material_grade_match": material_grade_match,
            "tool_age_cycles": tool_age_cycles,
            "setup_deviation": setup_deviation.round(4),
            "last_batch_reject_rate": last_batch_reject_rate.round(4),
            "ambient_temp": ambient_temp.round(2),
            "job_complexity_score": job_complexity_score,
            "batch_failure": batch_failure,
        }
    )
    return frame


def build_supplychain_dataset() -> pd.DataFrame:
    """Assemble the 3,000-row supply chain dataset."""

    row_count = 3000
    rows_per_sku = row_count // len(SKU_IDS)
    timestamps = pd.date_range(start=datetime(2026, 1, 1), periods=rows_per_sku, freq="D")
    frames: list[pd.DataFrame] = []

    for sku_index, sku_id in enumerate(SKU_IDS):
        days_of_stock_remaining = _clip(RNG.normal(24 - sku_index * 0.2, 10.5, size=rows_per_sku), 0, 60)
        supplier_lead_time_trend = _clip(RNG.normal(8 + sku_index * 0.25, 4.0, size=rows_per_sku), 3, 30)
        open_po_coverage = _clip(RNG.normal(0.85, 0.45, size=rows_per_sku), 0.0, 2.0)
        demand_forecast_delta = _clip(RNG.normal(0.12, 0.22, size=rows_per_sku), -0.3, 0.8)
        shared_sku_contention = RNG.integers(1, 6, size=rows_per_sku)
        supplier_reliability_score = _clip(RNG.normal(0.78, 0.12, size=rows_per_sku), 0.3, 1.0)
        machine_availability_impact = _clip(RNG.normal(0.82, 0.1, size=rows_per_sku), 0.5, 1.0)
        logistics_risk_index = _clip(RNG.beta(2.0, 5.0, size=rows_per_sku), 0.0, 1.0)

        stockout_pressure = (
            (10.0 - days_of_stock_remaining) / 10.0 * 1.8
            + np.maximum(0.0, supplier_lead_time_trend - days_of_stock_remaining) / 12.0 * 2.2
            + np.maximum(0.0, 0.6 - supplier_reliability_score) * 2.3
            + np.maximum(0.0, shared_sku_contention - 3) * 0.55
            + open_po_coverage * -0.6
            + demand_forecast_delta * 0.7
            + logistics_risk_index * 1.1
        )
        stockout_probability = 1.0 / (1.0 + np.exp(-(stockout_pressure - 1.8)))
        stockout_in_7_days = (RNG.random(rows_per_sku) < stockout_probability).astype(int)

        frames.append(
            pd.DataFrame(
                {
                    "sku_id": sku_id,
                    "timestamp": timestamps,
                    "days_of_stock_remaining": days_of_stock_remaining.round(2),
                    "supplier_lead_time_trend": supplier_lead_time_trend.round(2),
                    "open_po_coverage": open_po_coverage.round(3),
                    "demand_forecast_delta": demand_forecast_delta.round(3),
                    "shared_sku_contention": shared_sku_contention,
                    "supplier_reliability_score": supplier_reliability_score.round(3),
                    "machine_availability_impact": machine_availability_impact.round(3),
                    "logistics_risk_index": logistics_risk_index.round(3),
                    "stockout_in_7_days": stockout_in_7_days,
                }
            )
        )

    return pd.concat(frames, ignore_index=True)


def main() -> None:
    """Generate all CSV datasets and persist them under the data directory."""

    equipment = build_equipment_dataset()
    production = build_production_dataset(equipment)
    supplychain = build_supplychain_dataset()

    equipment_path = data_path("equipment_sensor_data.csv")
    production_path = data_path("production_batch_data.csv")
    supply_path = data_path("supply_chain_data.csv")

    equipment.to_csv(equipment_path, index=False)
    production.to_csv(production_path, index=False)
    supplychain.to_csv(supply_path, index=False)

    print(f"Wrote {len(equipment)} equipment rows to {equipment_path}")
    print(f"Wrote {len(production)} production rows to {production_path}")
    print(f"Wrote {len(supplychain)} supply-chain rows to {supply_path}")


if __name__ == "__main__":
    main()
