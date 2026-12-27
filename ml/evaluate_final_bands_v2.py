import pandas as pd
import joblib

MODEL = joblib.load("ml/upi_fraud_model_v2.pkl")
PATH = "dataset/PS_20174392719_1491204439457_log.csv"

FEATURES = [
    "step", "type", "amount",
    "oldbalanceOrg", "oldbalanceDest"
]

REVIEW_THRESHOLD = 0.70
BLOCK_THRESHOLD = 0.90

counts = {
    "APPROVE": 0, "REVIEW": 0, "BLOCK": 0,
    "APPROVE_FRAUD": 0, "REVIEW_FRAUD": 0,
    "BLOCK_FRAUD": 0, "BLOCK_NORMAL": 0
}

for chunk in pd.read_csv(PATH, chunksize=200000):
    data = chunk[chunk["step"] > 378]
    if data.empty:
        continue

    scores = MODEL.predict_proba(data[FEATURES])[:, 1]
    labels = data["isFraud"].tolist()

    for score, actual in zip(scores, labels):
        if score >= BLOCK_THRESHOLD:
            decision = "BLOCK"
        elif score >= REVIEW_THRESHOLD:
            decision = "REVIEW"
        else:
            decision = "APPROVE"

        counts[decision] += 1

        if actual == 1:
            counts[decision + "_FRAUD"] += 1
        elif decision == "BLOCK":
            counts["BLOCK_NORMAL"] += 1

fraud = sum([
    counts["APPROVE_FRAUD"],
    counts["REVIEW_FRAUD"],
    counts["BLOCK_FRAUD"]
])

captured = counts["REVIEW_FRAUD"] + counts["BLOCK_FRAUD"]

print("\nFINAL TEST DECISION BANDS")
print("=" * 45)
print("APPROVE:", counts["APPROVE"])
print("REVIEW:", counts["REVIEW"])
print("BLOCK:", counts["BLOCK"])
print("\nFraud in APPROVE:", counts["APPROVE_FRAUD"])
print("Fraud in REVIEW:", counts["REVIEW_FRAUD"])
print("Fraud in BLOCK:", counts["BLOCK_FRAUD"])
print("Normal transactions BLOCKED:", counts["BLOCK_NORMAL"])
print("\nTotal actual fraud:", fraud)
print("Combined fraud capture:", round(captured / fraud, 4))
print("BLOCK precision:", round(
    counts["BLOCK_FRAUD"] / counts["BLOCK"], 4
) if counts["BLOCK"] else 0)
print("\nEvaluation completed.")
