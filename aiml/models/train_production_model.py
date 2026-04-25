"""Train the production batch scrap model."""

from __future__ import annotations

import sys
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier


PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from aiml.shared import PRODUCTION_FEATURES, data_path, model_path, write_joblib


def load_production_frame() -> pd.DataFrame:
    """Load the synthetic production dataset from disk."""

    return pd.read_csv(data_path("production_batch_data.csv"))


def main() -> None:
    """Train the production scrap classifier and persist metrics and plots."""

    frame = load_production_frame()
    x_train, x_test, y_train, y_test = train_test_split(
        frame.loc[:, PRODUCTION_FEATURES],
        frame["batch_failure"],
        test_size=0.2,
        random_state=42,
        stratify=frame["batch_failure"],
    )

    model = XGBClassifier(
        n_estimators=250,
        max_depth=4,
        learning_rate=0.08,
        subsample=0.9,
        colsample_bytree=0.9,
        objective="binary:logistic",
        eval_metric="logloss",
        random_state=42,
        tree_method="hist",
    )
    model.fit(x_train, y_train)

    probabilities = model.predict_proba(x_test)[:, 1]
    predictions = (probabilities >= 0.5).astype(int)
    print(f"Production accuracy: {accuracy_score(y_test, predictions):.4f}")
    print(f"Production precision: {precision_score(y_test, predictions):.4f}")
    print(f"Production recall: {recall_score(y_test, predictions):.4f}")
    print(f"Production F1: {f1_score(y_test, predictions):.4f}")

    importance = pd.Series(model.feature_importances_, index=PRODUCTION_FEATURES).sort_values(ascending=False)
    plot_path = model_path("production_importance.png")
    plt.figure(figsize=(10, 5))
    importance.plot(kind="bar", color="#1f9d55")
    plt.title("Production Scrap Feature Importance")
    plt.ylabel("Importance")
    plt.tight_layout()
    plt.savefig(plot_path, dpi=160)
    plt.close()

    write_joblib(model_path("production_xgb.joblib"), {
        "model": model,
        "feature_names": PRODUCTION_FEATURES,
    })
    print("Saved production model artifact to models/saved/production_xgb.joblib")


if __name__ == "__main__":
    main()
