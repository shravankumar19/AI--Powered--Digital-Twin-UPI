
import joblib
import pandas as pd
import numpy as np

from sklearn.metrics import (
    average_precision_score,
    roc_auc_score,
    confusion_matrix,
    classification_report
)

DATA_PATH = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL_PATH = "ml/upi_fraud_model_v2.pkl"

FEATURES = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

CHUNK_SIZE = 200_000

print("Loading saved Random Forest model...")
model = joblib.load(MODEL_PATH)

print("Evaluating chronological test data (step > 378)...")

all_actual = []
all_probabilities = []

for chunk in pd.read_csv(
    DATA_PATH,
    usecols=FEATURES + ["isFraud"],
    chunksize=CHUNK_SIZE
):
    test = chunk[chunk["step"] > 378]

    if test.empty:
        continue

    X = test[FEATURES]
    y = test["isFraud"].astype(int)

    probabilities = model.predict_proba(X)[:, 1]

    all_actual.extend(y.tolist())
    all_probabilities.extend(probabilities.tolist())

    print("Evaluated rows:", len(all_actual))

y_true = np.array(all_actual)
y_prob = np.array(all_probabilities)
y_pred = (y_prob >= 0.5).astype(int)

print("\n========== MODEL V2 RESULTS ==========")
print("Test rows:", len(y_true))
print("Fraud cases:", int(y_true.sum()))
print("Normal cases:", int((y_true == 0).sum()))

print("\nPR-AUC:", average_precision_score(y_true, y_prob))
print("ROC-AUC:", roc_auc_score(y_true, y_prob))

print("\nConfusion Matrix:")
print(confusion_matrix(y_true, y_pred))

print("\nClassification Report:")
print(classification_report(y_true, y_pred, zero_division=0))

print("======================================")
