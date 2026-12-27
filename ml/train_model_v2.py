import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.metrics import (
    average_precision_score,
    classification_report,
    confusion_matrix,
    roc_auc_score
)

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading PaySim dataset...")

df = pd.read_csv(PATH)

# Chronological split
train = df[df.step <= 323].copy()
valid = df[(df.step > 323) & (df.step <= 378)].copy()
test = df[df.step > 378].copy()

# Only pre-transaction information
features = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

X_train = train[features]
y_train = train["isFraud"]

X_valid = valid[features]
y_valid = valid["isFraud"]

X_test = test[features]
y_test = test["isFraud"]

preprocessor = ColumnTransformer([
    ("type", OneHotEncoder(handle_unknown="ignore"), ["type"]),
    ("numeric", "passthrough", [
        "step", "amount", "oldbalanceOrg", "oldbalanceDest"
    ])
])

model = Pipeline([
    ("preprocessor", preprocessor),
    ("classifier", RandomForestClassifier(
        n_estimators=60,
        max_depth=10,
        min_samples_leaf=10,
        class_weight="balanced",
        n_jobs=2,
        random_state=42
    ))
])

print("Training rows:", len(train))
print("Validation rows:", len(valid))
print("Test rows:", len(test))

print("\nTraining leakage-reduced model...")
model.fit(X_train, y_train)

print("\nValidation PR-AUC:")
valid_prob = model.predict_proba(X_valid)[:, 1]
print(average_precision_score(y_valid, valid_prob))

print("\nEvaluating untouched chronological test set...")
test_prob = model.predict_proba(X_test)[:, 1]
test_pred = (test_prob >= 0.5).astype(int)

print("Test PR-AUC:", average_precision_score(y_test, test_prob))
print("Test ROC-AUC:", roc_auc_score(y_test, test_prob))

print("\nConfusion matrix:")
print(confusion_matrix(y_test, test_pred))

print("\nClassification report:")
print(classification_report(y_test, test_pred, zero_division=0))

print("\nExperiment 2 completed!")

import joblib
joblib.dump(model, "ml/upi_fraud_model_v2.pkl")
print("Model saved successfully!")
