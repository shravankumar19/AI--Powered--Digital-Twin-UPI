import pandas as pd
import joblib

DATA_PATH = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL_PATH = "ml/upi_fraud_model_v2.pkl"

FEATURES = [
    "step", "type", "amount",
    "oldbalanceOrg", "oldbalanceDest"
]

model = joblib.load(MODEL_PATH)

results = {
    "VALIDATION": {"y": [], "scores": []},
    "TEST": {"y": [], "scores": []}
}

print("Evaluating three-level fraud decisions...")

for chunk in pd.read_csv(DATA_PATH, chunksize=200000):
    validation = chunk[
        (chunk["step"] > 323) & (chunk["step"] <= 378)
    ]
    test = chunk[chunk["step"] > 378]

    for name, data in [
        ("VALIDATION", validation),
        ("TEST", test)
    ]:
        if data.empty:
            continue

        scores = model.predict_proba(data[FEATURES])[:, 1]

        results[name]["y"].extend(data["isFraud"].tolist())
        results[name]["scores"].extend(scores.tolist())


def evaluate(name, data):
    y = data["y"]
    scores = data["scores"]

    approve = [s < 0.80 for s in scores]
    review = [0.80 <= s < 0.90 for s in scores]
    block = [s >= 0.90 for s in scores]

    fraud_total = sum(y)

    def fraud_count(mask):
        return sum(
            actual == 1 and selected
            for actual, selected in zip(y, mask)
        )

    def normal_count(mask):
        return sum(
            actual == 0 and selected
            for actual, selected in zip(y, mask)
        )

    blocked_fraud = fraud_count(block)
    blocked_normal = normal_count(block)
    reviewed_fraud = fraud_count(review)
    approved_fraud = fraud_count(approve)

    block_count = sum(block)
    review_count = sum(review)
    approve_count = sum(approve)

    print("\n" + "=" * 55)
    print(name, "DECISION RESULTS")
    print("=" * 55)
    print("Total transactions:", len(y))
    print("Actual fraud:", fraud_total)

    print("\nAPPROVE (< 0.80)")
    print("Transactions:", approve_count)
    print("Fraud missed:", approved_fraud)

    print("\nREVIEW (0.80 to < 0.90)")
    print("Transactions:", review_count)
    print("Fraud found:", reviewed_fraud)

    print("\nBLOCK (>= 0.90)")
    print("Transactions:", block_count)
    print("Fraud blocked:", blocked_fraud)
    print("Normal transactions blocked:", blocked_normal)

    precision = (
        blocked_fraud / block_count if block_count else 0
    )
    recall = (
        blocked_fraud / fraud_total if fraud_total else 0
    )

    print("\nBLOCK PRECISION:", round(precision, 4))
    print("BLOCK RECALL:", round(recall, 4))

    flagged = review_count + block_count
    flagged_fraud = reviewed_fraud + blocked_fraud

    print("\nTOTAL REVIEW + BLOCK:", flagged)
    print(
        "Combined fraud capture:",
        round(flagged_fraud / fraud_total, 4)
        if fraud_total else 0
    )


for name, data in results.items():
    evaluate(name, data)

print("\nThree-level evaluation completed.")
