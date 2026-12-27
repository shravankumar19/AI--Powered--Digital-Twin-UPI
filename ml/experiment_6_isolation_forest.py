import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    average_precision_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix
)

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading PaySim data...")

df = pd.read_csv(PATH)

# Use chronological training period
train = df[df.step <= 323].copy()
test = df[df.step > 378].copy()

# Sample normal training transactions
train_normal = train[train.isFraud == 0].sample(
    n=100000, random_state=42
)

# Keep all fraud cases and sample normal test cases
test_fraud = test[test.isFraud == 1]
test_normal = test[test.isFraud == 0].sample(
    n=100000, random_state=42
)

test_sample = pd.concat([
    test_fraud, test_normal
]).sample(frac=1, random_state=42)

features = [
    "step",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

X_train = train_normal[features]
X_test = test_sample[features]
y_test = test_sample["isFraud"]

print("Normal training rows:", len(X_train))
print("Test sample rows:", len(X_test))
print("Fraud test rows:", int(y_test.sum()))

print("\nScaling features...")
scaler = StandardScaler()

X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

print("\nTraining Isolation Forest...")

model = IsolationForest(
    n_estimators=100,
    contamination=0.01,
    max_samples=10000,
    random_state=42,
    n_jobs=2
)

model.fit(X_train_scaled)

# Isolation Forest returns -1 for anomalies and 1 for normal
predictions = model.predict(X_test_scaled)
predictions = (predictions == -1).astype(int)

print("\nEXPERIMENT 6 RESULTS")

print("Precision:", precision_score(
    y_test, predictions, zero_division=0
))

print("Recall:", recall_score(
    y_test, predictions, zero_division=0
))

print("F1:", f1_score(
    y_test, predictions, zero_division=0
))

print("\nConfusion matrix:")
print(confusion_matrix(y_test, predictions))

print("\nExperiment 6 completed!")
