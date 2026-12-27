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

# Recreate the original chronological split
train = df[df.step <= 323].copy()
test = df[df.step > 378].copy()

# Recreate Experiment 5's exact training sample
fraud = train[train.isFraud == 1]
normal = train[train.isFraud == 0].sample(
    n=200000,
    random_state=42
)

train_sample = pd.concat([fraud, normal]).sample(
    frac=1,
    random_state=42
)

# Reconstruct the exact OneHotEncoder used by XGBoost V1
encoder = OneHotEncoder(handle_unknown="ignore")
encoder.fit(train_sample[["type"]])

numeric_columns = [
    "step",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

test_type = encoder.transform(test[["type"]]).toarray()

X_test_xgb = np.hstack([
    test[numeric_columns].values,
    test_type
])

# RandomForest V2 expects the original DataFrame columns
features_v2 = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

X_test_rf = test[features_v2]
y_test = test["isFraud"].values

print("Test transactions:", len(y_test))
print("Fraud cases:", int(y_test.sum()))
print("Loading saved models...")

xgb = joblib.load("ml/upi_xgboost_v1.pkl")
rf = joblib.load("ml/upi_fraud_model_v2.pkl")

# Predict using each model's correct input format
print("Predicting with XGBoost V1...")
xgb_prob = xgb.predict_proba(X_test_xgb)[:, 1]

print("Predicting with RandomForest V2...")
rf_prob = rf.predict_proba(X_test_rf)[:, 1]

def evaluate(name, probabilities):
    predictions = (probabilities >= 0.5).astype(int)

    print(f"\n{'=' * 45}")
    print(name)
    print("=" * 45)

    print("PR-AUC:", round(
        average_precision_score(y_test, probabilities), 6
    ))
    print("ROC-AUC:", round(
        roc_auc_score(y_test, probabilities), 6
    ))
    print("Precision:", round(
        precision_score(y_test, predictions, zero_division=0), 6
    ))
    print("Recall:", round(
        recall_score(y_test, predictions, zero_division=0), 6
    ))
    print("F1:", round(
        f1_score(y_test, predictions, zero_division=0), 6
    ))
    print("Confusion matrix:")
    print(confusion_matrix(y_test, predictions))

evaluate("XGBOOST V1", xgb_prob)
evaluate("RANDOM FOREST V2", rf_prob)

print("\nComparison completed!")
print("Both models were evaluated on the same chronological test set.")
print("Note: Their training configurations are different.")
