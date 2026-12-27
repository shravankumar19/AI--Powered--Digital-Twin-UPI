
import joblib
import pandas as pd
import numpy as np

from sklearn.metrics import (
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix
)

DATA_PATH = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL_PATH = "ml/upi_fraud_model_v2.pkl"

CHUNK_SIZE = 200_000

FEATURES = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

THRESHOLDS = [0.80, 0.90]

print("Loading RandomForest V2...")
model = joblib.load(MODEL_PATH)

y_values = []
probabilities = []

print("Loading untouched chronological test data...")

for chunk in pd.read_csv(DATA_PATH, chunksize=CHUNK_SIZE):
    test = chunk[chunk["step"] > 378]

    if test.empty:
        continue

    X = test[FEATURES]
    y = test["isFraud"].to_numpy()

    fraud_index = list(model.classes_).index(1)
    probs = model.predict_proba(X)[:, fraud_index]

    y_values.append(y)
    probabilities.append(probs)

y_true = np.concatenate(y_values)
y_prob = np.concatenate(probabilities)

print("\nTEST DATA SUMMARY")
print("-" * 65)
print("Test transactions:", len(y_true))
print("Fraud cases:", int(y_true.sum()))
print("Normal cases:", int((y_true == 0).sum()))

print("\nBINARY THRESHOLD EVALUATION")
print("-" * 65)

for threshold in THRESHOLDS:
    predictions = (y_prob >= threshold).astype(int)

    precision = precision_score(
        y_true, predictions, zero_division=0
    )
    recall = recall_score(
        y_true, predictions, zero_division=0
    )
    f1 = f1_score(
        y_true, predictions, zero_division=0
    )

    tn, fp, fn, tp = confusion_matrix(
        y_true, predictions, labels=[0, 1]
    ).ravel()

    print(f"\nThreshold: {threshold:.2f}")
    print(f"Precision: {precision:.4f}")
    print(f"Recall:    {recall:.4f}")
    print(f"F1 Score:  {f1:.4f}")
    print(f"True Positives:  {tp:,}")
    print(f"False Positives: {fp:,}")
    print(f"True Negatives:  {tn:,}")
    print(f"False Negatives: {fn:,}")
    print(f"Total Alerts:    {tp + fp:,}")

print("\nTHREE-LEVEL DECISION POLICY")
print("-" * 65)

approve = y_prob < 0.80
review = (y_prob >= 0.80) & (y_prob < 0.90)
block = y_prob >= 0.90

for name, mask in [
    ("APPROVE", approve),
    ("REVIEW", review),
    ("BLOCK", block)
]:
    count = int(mask.sum())
    fraud_count = int(y_true[mask].sum())
    normal_count = count - fraud_count

    print(f"\n{name}")
    print("Transactions:", count)
    print("Fraud cases:", fraud_count)
    print("Normal cases:", normal_count)

print("\nTest evaluation completed.")
