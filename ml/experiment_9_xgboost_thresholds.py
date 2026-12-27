import pandas as pd
import numpy as np
import joblib

from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import (
    average_precision_score,
    roc_auc_score,
    precision_score,
    recall_score,
    f1_score
)

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading dataset...")
df = pd.read_csv(PATH)

train = df[df.step <= 323].copy()
valid = df[(df.step > 323) & (df.step <= 378)].copy()

# Reproduce Experiment 5 training sample
fraud = train[train.isFraud == 1]
normal = train[train.isFraud == 0].sample(
    n=200000,
    random_state=42
)

train_sample = pd.concat([fraud, normal]).sample(
    frac=1,
    random_state=42
)

# Reconstruct original encoder
encoder = OneHotEncoder(handle_unknown="ignore")
encoder.fit(train_sample[["type"]])

numeric_columns = [
    "step", "amount", "oldbalanceOrg", "oldbalanceDest"
]

valid_type = encoder.transform(valid[["type"]]).toarray()

X_valid = np.hstack([
    valid[numeric_columns].values,
    valid_type
])

y_valid = valid["isFraud"].values

print("Loading XGBoost V1...")
model = joblib.load("ml/upi_xgboost_v1.pkl")

print("Generating validation predictions...")
probabilities = model.predict_proba(X_valid)[:, 1]

print("\nVALIDATION DATA")
print("Transactions:", len(y_valid))
print("Fraud cases:", int(y_valid.sum()))
print("PR-AUC:", round(
    average_precision_score(y_valid, probabilities), 6
))
print("ROC-AUC:", round(
    roc_auc_score(y_valid, probabilities), 6
))

print("\nTHRESHOLD COMPARISON")
print(
    f"{'Threshold':<12}{'Precision':<14}"
    f"{'Recall':<12}{'F1':<12}{'Alerts':<10}"
)

for threshold in [0.50, 0.60, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 0.99]:
    predictions = (probabilities >= threshold).astype(int)

    precision = precision_score(
        y_valid, predictions, zero_division=0
    )
    recall = recall_score(
        y_valid, predictions, zero_division=0
    )
    f1 = f1_score(
        y_valid, predictions, zero_division=0
    )

    print(
        f"{threshold:<12.2f}{precision:<14.4f}"
        f"{recall:<12.4f}{f1:<12.4f}"
        f"{int(predictions.sum()):<10}"
    )

print("\nExperiment 9 completed!")
