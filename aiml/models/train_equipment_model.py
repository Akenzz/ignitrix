"""Train the equipment anomaly and failure models."""

from __future__ import annotations

import sys
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.shared import EQUIPMENT_FEATURES, data_path, model_path, scaled_probability, write_joblib


def load_equipment_frame() -> pd.DataFrame:
    """Load the synthetic equipment dataset from disk."""

    return pd.read_csv(data_path("equipment_sensor_data.csv"))


def train_isolation_forest(frame: pd.DataFrame) -> dict:
    """Train the anomaly detector and capture scaling metadata."""

    model = IsolationForest(contamination=0.15, random_state=42, n_estimators=300)
    model.fit(frame.loc[:, EQUIPMENT_FEATURES])
    raw_scores = -model.decision_function(frame.loc[:, EQUIPMENT_FEATURES])
    scaled_scores = scaled_probability(raw_scores)
    return {
        "model": model,
        "feature_names": EQUIPMENT_FEATURES,
        "score_min": float(raw_scores.min()),
        "score_max": float(raw_scores.max()),
        "smoothed_scores": scaled_scores,
    }


def train_failure_classifier(frame: pd.DataFrame) -> tuple[RandomForestClassifier, pd.DataFrame, pd.Series]:
    """Train the binary failure classifier and return the test split."""

    x_train, x_test, y_train, y_test = train_test_split(
        frame.loc[:, EQUIPMENT_FEATURES],
        frame["failure_label"],
        test_size=0.2,
        random_state=42,
        stratify=frame["failure_label"],
    )
    classifier = RandomForestClassifier(n_estimators=300, random_state=42, class_weight="balanced")
    classifier.fit(x_train, y_train)
    predictions = classifier.predict(x_test)
    print("Equipment failure classification report:\n", classification_report(y_test, predictions))
    return classifier, x_test, y_test


def save_feature_importance_plot(model: RandomForestClassifier) -> None:
    """Persist the trained feature importance chart for quick inspection."""

    plot_path = model_path("equipment_importance.png")
    plt.figure(figsize=(10, 5))
    importances = pd.Series(model.feature_importances_, index=EQUIPMENT_FEATURES).sort_values(ascending=False)
    importances.plot(kind="bar", color="#2f6fed")
    plt.title("Equipment Failure Feature Importance")
    plt.ylabel("Importance")
    plt.tight_layout()
    plt.savefig(plot_path, dpi=160)
    plt.close()


def main() -> None:
    """Train both equipment models and save their artifacts."""

    frame = load_equipment_frame()
    equipment_if = train_isolation_forest(frame)
    equipment_rf, _, _ = train_failure_classifier(frame)

    print("Equipment feature importances:")
    for feature, importance in sorted(zip(EQUIPMENT_FEATURES, equipment_rf.feature_importances_), key=lambda item: item[1], reverse=True):
        print(f"  {feature}: {importance:.4f}")

    smoothed = pd.Series(equipment_if["smoothed_scores"])
    smoothed_by_machine = (
        frame.assign(anomaly_score=smoothed)
        .groupby("machine_id")["anomaly_score"]
        .rolling(window=10, min_periods=1)
        .mean()
        .reset_index(level=0, drop=True)
    )
    print("Smoothed anomaly scores sample:")
    print(smoothed_by_machine.head(20).round(4).to_string(index=False))

    write_joblib(model_path("equipment_isolation_forest.joblib"), equipment_if)
    write_joblib(model_path("equipment_rf_classifier.joblib"), {
        "model": equipment_rf,
        "feature_names": EQUIPMENT_FEATURES,
    })
    save_feature_importance_plot(equipment_rf)
    print("Saved equipment model artifacts to models/saved/")


if __name__ == "__main__":
    main()
