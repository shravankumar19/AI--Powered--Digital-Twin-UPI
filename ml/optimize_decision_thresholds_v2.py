import pandas as pd
import joblib
from sklearn.metrics import precision_score, recall_score, f1_score

DATA_PATH = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL_PATH = "ml/upi_fraud_model_v2.pkl"

FEATURES = [
    "step", "type", "amount",
    "oldbalanceOrg", "oldbalanceDest"
]

model = joblib.load(MODEL_PATH)

y_true = []
scores_all = []

print("Loading validation dataset...")

for chunk in pd.read_csv(DATA_PATH, chunksize=200000):
    data = chunk[
        (chunk["step"] > 323) &
        (chunk["step"] <= 378)
    ]

    if data.empty:
        continue

    scores = model.predict_proba(data[FEATURES])[:, 1]
    y_true.extend(data["isFraud"].tolist())
    scores_all.extend(scores.tolist())

print("\nVALIDATION DECISION BAND COMPARISON")
print("=" * 100)
print(
    f"{'Review':<10}{'Block':<10}{'Approve':<12}"
    f"{'Review':<12}{'Block':<12}{'Fraud Captured':<17}"
    f"{'Block Precision':<17}"
)

best = None

for review_threshold in [0.50, 0.60, 0.70, 0.75, 0.80]:
    for block_threshold in [0.80, 0.85, 0.90, 0.95]:
        if review_threshold >= block_threshold:
            continue

        approve = sum(s < review_threshold for s in scores_all)
        review = sum(
            review_threshold <= s < block_threshold
            for s in scores_all
        )
        block = sum(s >= block_threshold for s in scores_all)

        fraud_total = sum(y_true)

        captured = sum(
            actual == 1 and score >= review_threshold
            for actual, score in zip(y_true, scores_all)
        )

        blocked_fraud = sum(
            actual == 1 and score >= block_threshold
            for actual, score in zip(y_true, scores_all)
        )

        block_precision = (
            blocked_fraud / block if block else 0
        )
        capture_rate = (
            captured / fraud_total if fraud_total else 0
        )

        print(
            f"{review_threshold:<10.2f}"
            f"{block_threshold:<10.2f}"
            f"{approve:<12}"
            f"{review:<12}"
            f"{block:<12}"
            f"{capture_rate:<17.4f}"
            f"{block_precision:<17.4f}"
        )

print("\nValidation comparison completed.")
