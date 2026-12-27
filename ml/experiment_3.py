import pandas as pd
import joblib
from sklearn.metrics import (
    precision_score,
    recall_score,
    f1_score,
    average_precision_score
)

DATASET = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL = "ml/upi_fraud_model_v2.pkl"

print("Loading saved model...")
model = joblib.load(MODEL)

print("Loading chronological test data...")
df = pd.read_csv(DATASET)
test = df[df["step"] > 378].copy()

features = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

X_test = test[features]
y_test = test["isFraud"]

print("Test transactions:", len(test))
print("Actual fraud cases:", int(y_test.sum()))

print("\nGenerating predictions...")
probabilities = model.predict_proba(X_test)[:, 1]

print("\nPR-AUC:", average_precision_score(y_test, probabilities))

print("\nTHRESHOLD COMPARISON")
print("-" * 75)
print(f"{'Threshold':<12}{'Precision':<15}{'Recall':<15}{'F1-score':<15}")

for threshold in [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]:
    predictions = (probabilities >= threshold).astype(int)

    precision = precision_score(y_test, predictions, zero_division=0)
    recall = recall_score(y_test, predictions, zero_division=0)
    f1 = f1_score(y_test, predictions, zero_division=0)

    print(
        f"{threshold:<12.1f}"
        f"{precision:<15.4f}"
        f"{recall:<15.4f}"
        f"{f1:<15.4f}"
    )

print("\nExperiment 3 completed!")
