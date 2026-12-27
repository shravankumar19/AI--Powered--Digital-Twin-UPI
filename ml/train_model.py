import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    average_precision_score,
    roc_auc_score
)
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline

DATASET = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading a controlled sample from PaySim...")

# Reproducible sample for the first baseline experiment
df = pd.read_csv(DATASET)

# Keep chronological boundaries
train = df[df["step"] <= 323].sample(
    n=min(250000, (df["step"] <= 323).sum()),
    random_state=42
)

valid = df[(df["step"] > 323) & (df["step"] <= 378)]
test = df[df["step"] > 378]

# Sample validation and test sets while retaining all fraud cases
def sample_with_all_fraud(data, max_rows, seed):
    fraud = data[data["isFraud"] == 1]
    normal = data[data["isFraud"] == 0]
    remaining = max(0, max_rows - len(fraud))
    return pd.concat([
        fraud,
        normal.sample(n=min(remaining, len(normal)), random_state=seed)
    ]).sample(frac=1, random_state=seed)

valid = sample_with_all_fraud(valid, 100000, 43)
test = sample_with_all_fraud(test, 150000, 44)

# Engineered features
def make_features(data):
    data = data.copy()
    data["origin_balance_change"] = (
        data["oldbalanceOrg"] - data["newbalanceOrig"]
    )
    data["destination_balance_change"] = (
        data["newbalanceDest"] - data["oldbalanceDest"]
    )
    data["origin_error"] = (
        data["oldbalanceOrg"] - data["amount"] - data["newbalanceOrig"]
    )
    return data

train = make_features(train)
valid = make_features(valid)
test = make_features(test)

features = [
    "step", "type", "amount",
    "oldbalanceOrg", "newbalanceOrig",
    "oldbalanceDest", "newbalanceDest",
    "origin_balance_change",
    "destination_balance_change",
    "origin_error"
]

categorical = ["type"]
numeric = [f for f in features if f not in categorical]

X_train, y_train = train[features], train["isFraud"]
X_valid, y_valid = valid[features], valid["isFraud"]
X_test, y_test = test[features], test["isFraud"]

preprocessor = ColumnTransformer([
    ("type", OneHotEncoder(handle_unknown="ignore"), categorical),
    ("numeric", "passthrough", numeric)
])

model = Pipeline([
    ("preprocessor", preprocessor),
    ("classifier", RandomForestClassifier(
        n_estimators=100,
        max_depth=12,
        min_samples_leaf=5,
        class_weight="balanced",
        n_jobs=2,
        random_state=42
    ))
])

print("\nTraining rows:", len(train))
print("Validation rows:", len(valid))
print("Test rows:", len(test))

print("\nTraining Random Forest...")
model.fit(X_train, y_train)

print("\nValidation results:")
valid_prob = model.predict_proba(X_valid)[:, 1]
print("Validation PR-AUC:", average_precision_score(y_valid, valid_prob))

# Initial threshold for baseline evaluation
test_prob = model.predict_proba(X_test)[:, 1]
test_pred = (test_prob >= 0.5).astype(int)

print("\nTEST RESULTS")
print("PR-AUC:", average_precision_score(y_test, test_prob))
print("ROC-AUC:", roc_auc_score(y_test, test_prob))
print("\nConfusion matrix:")
print(confusion_matrix(y_test, test_pred))
print("\nClassification report:")
print(classification_report(y_test, test_pred, zero_division=0))

print("\nBaseline training completed!")
