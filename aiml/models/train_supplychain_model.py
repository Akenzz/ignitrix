"""Train the supply chain stockout models."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LinearRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.shared import SUPPLYCHAIN_FEATURES, data_path, model_path, write_joblib


def load_supplychain_frame() -> pd.DataFrame:
    """Load the synthetic supply chain dataset from disk."""

    return pd.read_csv(data_path("supply_chain_data.csv"))


def _build_days_until_stockout_target(frame: pd.DataFrame) -> pd.Series:
    """Create a smooth regression target that is consistent with the label."""

    return (
        frame["days_of_stock_remaining"]
        - frame["supplier_lead_time_trend"] * 0.75
        - frame["open_po_coverage"] * 4.5
        - frame["shared_sku_contention"] * 0.8
        - frame["logistics_risk_index"] * 6.0
        + frame["supplier_reliability_score"] * 4.0
        + frame["machine_availability_impact"] * 2.0
        + frame["demand_forecast_delta"] * 3.0
    ).clip(lower=0.0, upper=60.0)


def main() -> None:
    """Train the stockout classifier and the days-until-stockout regressor."""

    frame = load_supplychain_frame()
    x_train, x_test, y_train, y_test = train_test_split(
        frame.loc[:, SUPPLYCHAIN_FEATURES],
        frame["stockout_in_7_days"],
        test_size=0.2,
        random_state=42,
        stratify=frame["stockout_in_7_days"],
    )

    classifier = RandomForestClassifier(n_estimators=350, random_state=42, class_weight="balanced")
    classifier.fit(x_train, y_train)
    predictions = classifier.predict(x_test)

    print(f"Supply chain accuracy: {accuracy_score(y_test, predictions):.4f}")
    print(f"Supply chain precision: {precision_score(y_test, predictions):.4f}")
    print(f"Supply chain recall: {recall_score(y_test, predictions):.4f}")
    print(f"Supply chain F1: {f1_score(y_test, predictions):.4f}")

    regression_target = _build_days_until_stockout_target(frame)
    regressor = LinearRegression()
    regressor.fit(frame.loc[:, SUPPLYCHAIN_FEATURES], regression_target)

    write_joblib(model_path("supplychain_rf.joblib"), {
        "model": classifier,
        "feature_names": SUPPLYCHAIN_FEATURES,
    })
    write_joblib(model_path("supplychain_days_predictor.joblib"), {
        "model": regressor,
        "feature_names": SUPPLYCHAIN_FEATURES,
    })
    print("Saved supply chain model artifacts to models/saved/")


if __name__ == "__main__":
    main()
