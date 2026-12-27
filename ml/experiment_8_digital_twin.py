
import joblib
import numpy as np
import pandas as pd

print("Loading trained XGBoost model...")

model = joblib.load("ml/upi_xgboost_v1.pkl")

transaction_types = [
    "CASH_IN",
    "CASH_OUT",
    "DEBIT",
    "PAYMENT",
    "TRANSFER"
]

def predict_transaction(step, tx_type, amount,
                        oldbalance_org, oldbalance_dest):

    if tx_type not in transaction_types:
        raise ValueError("Unknown transaction type")

    numeric_features = [
        step, amount, oldbalance_org, oldbalance_dest
    ]

    type_features = [
        1 if tx_type == category else 0
        for category in transaction_types
    ]

    features = np.array(
        [numeric_features + type_features],
        dtype=float
    )

    probability = float(model.predict_proba(features)[0][1])

    if probability >= 0.80:
        decision = "BLOCK"
    elif probability >= 0.30:
        decision = "REVIEW"
    else:
        decision = "APPROVE"

    return probability, decision


transactions = [
    (400, "PAYMENT", 1500, 10000, 5000),
    (410, "TRANSFER", 250000, 300000, 10000),
    (420, "CASH_OUT", 500000, 600000, 20000),
    (430, "CASH_IN", 2000, 5000, 1000),
    (440, "TRANSFER", 900000, 1000000, 0)
]

print("\nUPI TWIN - DIGITAL TRANSACTION SIMULATION")
print("=" * 65)

results = []

for i, tx in enumerate(transactions, start=1):
    probability, decision = predict_transaction(*tx)

    results.append({
        "Transaction": i,
        "Type": tx[1],
        "Amount": tx[2],
        "Fraud Probability": round(probability, 4),
        "Decision": decision
    })

    print(
        f"Transaction {i} | Type: {tx[1]} | "
        f"Amount: {tx[2]:,.2f} | "
        f"Risk: {probability:.2%} | "
        f"Decision: {decision}"
    )

result_df = pd.DataFrame(results)

print("\nSIMULATION SUMMARY")
print(result_df.to_string(index=False))

print("\nDecision counts:")
print(result_df["Decision"].value_counts())

print("\nExperiment 8 completed!")
