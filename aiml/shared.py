"""Shared utilities for the BharatAuto ColdGuard backend."""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

import joblib
import numpy as np
from dotenv import load_dotenv


_AIML_ROOT = Path(__file__).resolve().parent
_WORKSPACE_ROOT = _AIML_ROOT.parent
load_dotenv(_AIML_ROOT / ".env")
load_dotenv(_WORKSPACE_ROOT / ".env")


EQUIPMENT_FEATURES = [
    "spindle_vibration_rms",
    "motor_torque_current",
    "spindle_temp",
    "cutting_force_variance",
    "coolant_flow_rate",
    "axis_position_error",
    "spindle_speed_deviation",
    "power_consumption_delta",
]

PRODUCTION_FEATURES = [
    "machine_health_score",
    "operator_shift_hours",
    "material_grade_match",
    "tool_age_cycles",
    "setup_deviation",
    "last_batch_reject_rate",
    "ambient_temp",
    "job_complexity_score",
]

SUPPLYCHAIN_FEATURES = [
    "days_of_stock_remaining",
    "supplier_lead_time_trend",
    "open_po_coverage",
    "demand_forecast_delta",
    "shared_sku_contention",
    "supplier_reliability_score",
    "machine_availability_impact",
    "logistics_risk_index",
]

MACHINE_IDS = [f"M{i}" for i in range(1, 13)]
SKU_IDS = [f"SKU-{i:03d}" for i in range(1, 41)]


def aiml_root() -> Path:
    """Return the root directory that contains the project files."""

    return _AIML_ROOT


def workspace_root() -> Path:
    """Return the parent workspace directory that owns the project folder."""

    return _WORKSPACE_ROOT


def env_value(key: str, default: str | None = None) -> str | None:
    """Read an environment variable with a fallback default."""

    value = os.getenv(key)
    return value if value not in {None, ""} else default


def bool_env(key: str, default: bool = False) -> bool:
    """Parse a boolean environment variable."""

    raw = env_value(key)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def resolve_path(raw_path: str | None, fallback: Path) -> Path:
    """Resolve a possibly relative path against the project root."""

    if not raw_path:
        return fallback
    path = Path(raw_path).expanduser()
    if path.is_absolute():
        return path
    return (_AIML_ROOT / path).resolve()


def database_path() -> Path:
    """Return the SQLite database path from environment configuration."""

    return resolve_path(env_value("DB_PATH", "./database/bharat_auto.db"), _AIML_ROOT / "database" / "bharat_auto.db")


def reports_path() -> Path:
    """Return the directory used to persist generated incident reports."""

    path = _AIML_ROOT / "reports"
    path.mkdir(parents=True, exist_ok=True)
    return path


def data_path(*parts: str) -> Path:
    """Build a path under the project data directory."""

    path = _AIML_ROOT / "data"
    path.mkdir(parents=True, exist_ok=True)
    return path.joinpath(*parts)


def model_path(*parts: str) -> Path:
    """Build a path under the saved-model directory."""

    path = _AIML_ROOT / "models" / "saved"
    path.mkdir(parents=True, exist_ok=True)
    return path.joinpath(*parts)


def ensure_parent(path: Path) -> Path:
    """Create the parent directory for a path if needed."""

    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def load_json(path: Path, default: Any | None = None) -> Any:
    """Load JSON from disk and fall back to a default value on failure."""

    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, payload: Any) -> Path:
    """Write JSON to disk with UTF-8 encoding."""

    ensure_parent(path)
    path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")
    return path


def utc_now_iso() -> str:
    """Return the current UTC timestamp as an ISO-8601 string."""

    return datetime.now(timezone.utc).isoformat()


def sqlite_connection() -> sqlite3.Connection:
    """Create a SQLite connection configured for concurrent local access."""

    conn = sqlite3.connect(database_path(), timeout=30, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def fetch_one(query: str, params: Iterable[Any] = ()) -> dict[str, Any] | None:
    """Run a SQL query and return a single row as a dictionary."""

    with sqlite_connection() as conn:
        row = conn.execute(query, tuple(params)).fetchone()
        return dict(row) if row else None


def fetch_all(query: str, params: Iterable[Any] = ()) -> list[dict[str, Any]]:
    """Run a SQL query and return all rows as dictionaries."""

    with sqlite_connection() as conn:
        rows = conn.execute(query, tuple(params)).fetchall()
        return [dict(row) for row in rows]


def execute_write(query: str, params: Iterable[Any] = ()) -> int:
    """Execute a SQL write statement and return the affected row count."""

    with sqlite_connection() as conn:
        cursor = conn.execute(query, tuple(params))
        conn.commit()
        return cursor.rowcount


def execute_many(query: str, rows: list[tuple[Any, ...]]) -> None:
    """Execute a SQL insert/update statement for many parameter sets."""

    with sqlite_connection() as conn:
        conn.executemany(query, rows)
        conn.commit()


def read_joblib(path: Path) -> Any:
    """Load a serialized joblib artifact from disk."""

    return joblib.load(path)


def write_joblib(path: Path, payload: Any) -> Path:
    """Persist a serialized joblib artifact to disk."""

    ensure_parent(path)
    joblib.dump(payload, path)
    return path


def risk_level_from_probability(probability: float) -> str:
    """Map a probability to a human-readable risk tier."""

    if probability >= 0.85:
        return "critical"
    if probability >= 0.65:
        return "high"
    if probability >= 0.35:
        return "medium"
    return "low"


def reorder_quantity(days_remaining: float, burn_rate: float, buffer_days: float = 14.0) -> int:
    """Compute a practical reorder quantity from burn and remaining stock."""

    target = max(buffer_days, 7.0)
    return int(max(1.0, (target - days_remaining) * max(burn_rate, 1.0)))


def as_float(value: Any, default: float = 0.0) -> float:
    """Convert an arbitrary value to float with a default fallback."""

    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def as_int(value: Any, default: int = 0) -> int:
    """Convert an arbitrary value to int with a default fallback."""

    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def scaled_probability(values: np.ndarray) -> np.ndarray:
    """Scale an array to the 0-1 range while preserving rank order."""

    minimum = float(np.min(values))
    maximum = float(np.max(values))
    if np.isclose(minimum, maximum):
        return np.full_like(values, 0.5, dtype=float)
    return (values - minimum) / (maximum - minimum)


def ensure_numeric_frame(frame, columns: list[str]):
    """Return a numeric copy of a dataframe restricted to the given columns."""

    return frame.loc[:, columns].astype(float)


def machine_tooling(product_type: str) -> str:
    """Infer the tooling family that best matches a product type."""

    text = (product_type or "").lower()
    if any(token in text for token in {"gear", "shaft", "piston", "bearing"}):
        return "turning"
    if any(token in text for token in {"housing", "bracket", "cover", "fixture"}):
        return "milling"
    if any(token in text for token in {"finish", "polish", "grind"}):
        return "grinding"
    return "general"


def deadline_eta_hours(units_remaining: int, machine_health: float, hourly_rate: float) -> float:
    """Estimate completion hours from remaining units and machine health."""

    effective_rate = max(1.0, hourly_rate * max(0.3, machine_health))
    return float(units_remaining / effective_rate)
