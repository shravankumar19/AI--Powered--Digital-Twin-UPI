import pandas as pd
import joblib
from sklearn.metrics import precision_score, recall_score, f1_score

DATA_PATH = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL_PATH = "ml/upi_fraud_model_v2.pkl"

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

print("Loading validation data...")

for chunk in pd.read_csv(DATA_PATH, chunksize=200000):
    valid = chunk[(chunk["step"] > 323) & (chunk["step"] <= 378)]

    if valid.empty:
        continue

    X = valid[FEATURES]
    y = valid["isFraud"]

    probabilities = model.predict_proba(X)[:, 1]

    y_true.extend(y.tolist())
    y_scores.extend(probabilities.tolist())

print("\nVALIDATION THRESHOLD RESULTS")
print("-" * 75)
print(f"{'Threshold':<12}{'Precision':<15}{'Recall':<15}{'F1':<12}{'Alerts':<10}")

for threshold in [0.50, 0.60, 0.70, 0.80, 0.90, 0.95, 0.99]:
    predictions = [1 if score >= threshold else 0 for score in y_scores]

    precision = precision_score(y_true, predictions, zero_division=0)
    recall = recall_score(y_true, predictions, zero_division=0)
    f1 = f1_score(y_true, predictions, zero_division=0)
    alerts = sum(predictions)

    print(
        f"{threshold:<12.2f}"
        f"{precision:<15.4f}"
        f"{recall:<15.4f}"
        f"{f1:<12.4f}"
        f"{alerts:<10}"
    )

print("\nValidation evaluation completed.")