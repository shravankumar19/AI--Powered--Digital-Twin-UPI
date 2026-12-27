import pandas as pd
import numpy as np
import joblib

from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import (
    average_precision_score,
    roc_auc_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix
)

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading dataset...")
df = pd.read_csv(PATH)

train = df[df.step <= 323].copy()
test = df[df.step > 378].copy()

# Reproduce Experiment 5 training sample
fraud = train[train.isFraud == 1]
normal = train[train.isFraud == 0].sample(
    n=200000, random_state=42
)

train_sample = pd.concat([fraud, normal]).sample(
    frac=1, random_state=42
)

# Reconstruct original encoder
encoder = OneHotEncoder(handle_unknown="ignore")
encoder.fit(train_sample[["type"]])

numeric_columns = [
    "step", "amount", "oldbalanceOrg", "oldbalanceDest"
]

test_type = encoder.transform(test[["type"]]).toarray()

X_test = np.hstack([
    test[numeric_columns].values,
    test_type
])

y_test = test["isFraud"].values

print("Loading XGBoost V1...")
model = joblib.load("ml/upi_xgboost_v1.pkl")

print("Generating test predictions...")
probabilities = model.predict_proba(X_test)[:, 1]

print("\nFINAL TEST DATA")
print("Transactions:", len(y_test))
print("Fraud cases:", int(y_test.sum()))
print("PR-AUC:", round(
    average_precision_score(y_test, probabilities), 6
))
print("ROC-AUC:", round(
    roc_auc_score(y_test, probabilities), 6
))

print("\nTHRESHOLD EVALUATION")

for threshold in [0.90, 0.95, 0.99]:
    predictions = (probabilities >= threshold).astype(int)

    print(f"\nThreshold: {threshold}")
    print("Precision:", round(
        precision_score(y_test, predictions, zero_division=0), 4
    ))
    print("Recall:", round(
        recall_score(y_test, predictions, zero_division=0), 4
    ))
    print("F1:", round(
        f1_score(y_test, predictions, zero_division=0), 4
    ))
    print("Alerts:", int(predictions.sum()))
    print("Confusion matrix:")
    print(confusion_matrix(y_test, predictions))

# Three-level decision policy
review_threshold = 0.90
block_threshold = 0.95

approve = probabilities < review_threshold
review = (
    (probabilities >= review_threshold) &
    (probabilities < block_threshold)
)
block = probabilities >= block_threshold

print("\nTHREE-LEVEL DECISION POLICY")

for name, mask in [
    ("APPROVE", approve),
    ("REVIEW", review),
    ("BLOCK", block)
]:
    count = int(mask.sum())
    fraud_count = int(y_test[mask].sum())
    normal_count = count - fraud_count

    print(f"\n{name}")
    print("Transactions:", count)
    print("Fraud cases:", fraud_count)
    print("Normal cases:", normal_count)

captured = int(y_test[review | block].sum())

print("\nCOMBINED FRAUD CAPTURE")
print("Fraud caught by REVIEW + BLOCK:", captured)
print("Total fraud:", int(y_test.sum()))
print("Capture rate:", round(captured / y_test.sum(), 4))

print("\nExperiment 10 completed!")
