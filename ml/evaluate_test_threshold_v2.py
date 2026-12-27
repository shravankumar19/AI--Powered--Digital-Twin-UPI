
import pandas as pd
import joblib
from sklearn.metrics import (
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix
)

DATA_PATH = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL_PATH = "ml/upi_fraud_model_v2.pkl"
THRESHOLD = 0.90

FEATURES = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

model = joblib.load(MODEL_PATH)

y_true = []
y_scores = []

print("Evaluating on untouched test data...")

for chunk in pd.read_csv(DATA_PATH, chunksize=200000):
    test = chunk[chunk["step"] > 378]

    if test.empty:
        continue

    X = test[FEATURES]
    y = test["isFraud"]

    scores = model.predict_proba(X)[:, 1]

    y_true.extend(y.tolist())
    y_scores.extend(scores.tolist())

predictions = [
    1 if score >= THRESHOLD else 0
    for score in y_scores
]

print("\nTEST RESULTS")
print("=" * 45)
print("Threshold:", THRESHOLD)
print("Test records:", len(y_true))
print("Actual fraud:", sum(y_true))
print("Alerts:", sum(predictions))

print("Precision:", round(
    precision_score(y_true, predictions, zero_division=0), 4
))
print("Recall:", round(
    recall_score(y_true, predictions, zero_division=0), 4
))
print("F1:", round(
    f1_score(y_true, predictions, zero_division=0), 4
))

print("\nConfusion Matrix:")
print(confusion_matrix(y_true, predictions))

print("\nTest evaluation completed.")
