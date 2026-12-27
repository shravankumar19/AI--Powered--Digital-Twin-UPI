import pandas as pd
import numpy as np
import joblib

from xgboost import XGBClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.metrics import (
    average_precision_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score
)

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading dataset...")
df = pd.read_csv(PATH)

train = df[df.step <= 323].copy()
valid = df[(df.step > 323) & (df.step <= 378)].copy()
test = df[df.step > 378].copy()

# Reproducible training sample retaining all fraud cases
fraud = train[train.isFraud == 1]
normal = train[train.isFraud == 0].sample(
    n=200000, random_state=42
)
train = pd.concat([fraud, normal]).sample(
    frac=1, random_state=42
)

features = [
    "step", "type", "amount",
    "oldbalanceOrg", "oldbalanceDest"
]

def encode_data(train, valid, test):
    encoder = OneHotEncoder(handle_unknown="ignore")
    train_type = encoder.fit_transform(train[["type"]]).toarray()
    valid_type = encoder.transform(valid[["type"]]).toarray()
    test_type = encoder.transform(test[["type"]]).toarray()

    numeric = [
        "step", "amount", "oldbalanceOrg", "oldbalanceDest"
    ]

    X_train = np.hstack([train[numeric].values, train_type])
    X_valid = np.hstack([valid[numeric].values, valid_type])
    X_test = np.hstack([test[numeric].values, test_type])

    return X_train, X_valid, X_test

X_train, X_valid, X_test = encode_data(train, valid, test)

y_train = train.isFraud
y_valid = valid.isFraud
y_test = test.isFraud

print("Training rows:", len(train))
print("Validation rows:", len(valid))
print("Test rows:", len(test))

# Calculate imbalance weight from training data only
negative = int((y_train == 0).sum())
positive = int((y_train == 1).sum())
scale = negative / positive

print("\nTraining Random Forest...")
rf = RandomForestClassifier(
    n_estimators=60,
    max_depth=10,
    min_samples_leaf=10,
    class_weight="balanced",
    n_jobs=2,
    random_state=42
)
rf.fit(X_train, y_train)

print("Training XGBoost...")
xgb = XGBClassifier(
    n_estimators=150,
    max_depth=6,
    learning_rate=0.08,
    subsample=0.8,
    colsample_bytree=0.8,
    scale_pos_weight=scale,
    eval_metric="aucpr",
    tree_method="hist",
    n_jobs=2,
    random_state=42
)
xgb.fit(X_train, y_train)

def evaluate(name, model):
    probabilities = model.predict_proba(X_test)[:, 1]
    predictions = (probabilities >= 0.5).astype(int)

    print(f"\n{name}")
    print("PR-AUC:", average_precision_score(y_test, probabilities))
    print("ROC-AUC:", roc_auc_score(y_test, probabilities))
    print("Precision:", precision_score(y_test, predictions, zero_division=0))
    print("Recall:", recall_score(y_test, predictions, zero_division=0))
    print("F1:", f1_score(y_test, predictions, zero_division=0))

evaluate("RANDOM FOREST", rf)
evaluate("XGBOOST", xgb)

joblib.dump(xgb, "ml/upi_xgboost_v1.pkl")

print("\nXGBoost model saved!")
print("Experiment 5 completed!")
