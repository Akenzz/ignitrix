"""Inference helpers for the BharatAuto ColdGuard saved models."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from aiml.shared import (
    EQUIPMENT_FEATURES,
    PRODUCTION_FEATURES,
    SUPPLYCHAIN_FEATURES,
    bool_env,
    model_path,
    read_joblib,
    reorder_quantity,
    risk_level_from_probability,
)


@lru_cache(maxsize=1)
def load_equipment_artifacts() -> dict[str, Any]:
    """Load the equipment model artifacts from disk and cache them."""

    if not model_path("equipment_isolation_forest.joblib").exists():
        return {}
    return {
        "isolation_forest": read_joblib(model_path("equipment_isolation_forest.joblib")),
        "classifier": read_joblib(model_path("equipment_rf_classifier.joblib")),
    }


@lru_cache(maxsize=1)
def load_production_artifacts() -> dict[str, Any]:
    """Load the production model artifact from disk and cache it."""

    if not model_path("production_xgb.joblib").exists():
        return {}
    return read_joblib(model_path("production_xgb.joblib"))


@lru_cache(maxsize=1)
def load_supplychain_artifacts() -> dict[str, Any]:
    """Load the supply chain model artifacts from disk and cache them."""

    if not model_path("supplychain_rf.joblib").exists():
        return {}
    return {
        "classifier": read_joblib(model_path("supplychain_rf.joblib")),
        "days_predictor": read_joblib(model_path("supplychain_days_predictor.joblib")),
    }


def _to_frame(payload: dict[str, Any], columns: list[str]) -> pd.DataFrame:
    """Convert a feature dictionary into a single-row dataframe."""

    return pd.DataFrame([{column: float(payload[column]) for column in columns}])


def predict_equipment(readings: dict[str, Any]) -> dict[str, Any]:
    """Predict equipment anomaly score and failure risk from sensor readings."""

    artifacts = load_equipment_artifacts()
    if not artifacts:
        return {
            "anomaly_score": 0.5,
            "failure_predicted": False,
            "predicted_failure_hours": 48.0,
        }

    model_bundle = artifacts["isolation_forest"]
    classifier_bundle = artifacts["classifier"]
    frame = _to_frame(readings, EQUIPMENT_FEATURES)
    raw_score = -model_bundle["model"].decision_function(frame)[0]
    score_min = float(model_bundle.get("score_min", raw_score - 1e-6))
    score_max = float(model_bundle.get("score_max", raw_score + 1e-6))
    anomaly_score = float(np.clip((raw_score - score_min) / max(1e-6, score_max - score_min), 0.0, 1.0))
    failure_probability = float(classifier_bundle["model"].predict_proba(frame)[0, 1])
    failure_predicted = failure_probability >= 0.5
    predicted_failure_hours = float(np.clip((1.0 - anomaly_score) * 72.0, 1.0, 168.0))
    return {
        "anomaly_score": round(anomaly_score, 4),
        "failure_predicted": failure_predicted,
        "predicted_failure_hours": round(predicted_failure_hours, 2),
        "failure_probability": round(failure_probability, 4),
    }


def predict_production(features: dict[str, Any]) -> dict[str, Any]:
    """Predict production scrap risk from batch features."""

    artifacts = load_production_artifacts()
    if not artifacts:
        probability = 0.5
    else:
        frame = _to_frame(features, PRODUCTION_FEATURES)
        probability = float(artifacts["model"].predict_proba(frame)[0, 1])
    return {
        "scrap_probability": round(probability, 4),
        "risk_level": risk_level_from_probability(probability),
    }


def predict_supplychain(features: dict[str, Any]) -> dict[str, Any]:
    """Predict stockout risk and reorder quantity from supply chain features."""

    artifacts = load_supplychain_artifacts()
    if not artifacts:
        probability = 0.5
        days_until_stockout = 7.0
    else:
        frame = _to_frame(features, SUPPLYCHAIN_FEATURES)
        probability = float(artifacts["classifier"]["model"].predict_proba(frame)[0, 1])
        days_until_stockout = float(np.clip(artifacts["days_predictor"]["model"].predict(frame)[0], 0.0, 60.0))
    reorder_qty = reorder_quantity(days_until_stockout, burn_rate=max(1.0, 14.0 - days_until_stockout))
    return {
        "stockout_probability": round(probability, 4),
        "days_until_stockout": round(days_until_stockout, 2),
        "recommended_reorder_qty": int(reorder_qty),
    }


def demo_mode_enabled() -> bool:
    """Expose the shared demo-mode toggle to runtime callers."""

    return bool_env("DEMO_MODE", False)
