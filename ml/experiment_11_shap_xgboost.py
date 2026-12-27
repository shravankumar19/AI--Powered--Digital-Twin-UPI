import pandas as pd
import numpy as np
import joblib
import shap
import matplotlib.pyplot as plt

from sklearn.preprocessing import OneHotEncoder

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading dataset...")
df = pd.read_csv(PATH)

train = df[df.step <= 323].copy()
test = df[df.step > 378].copy()

# Reproduce Experiment 5 training sample for encoder consistency
fraud = train[train.isFraud == 1]
normal = train[train.isFraud == 0].sample(
    n=200000, random_state=42
)

train_sample = pd.concat([fraud, normal]).sample(
    frac=1, random_state=42
)

# Reconstruct the original one-hot encoder
encoder = OneHotEncoder(handle_unknown="ignore")
encoder.fit(train_sample[["type"]])

numeric_columns = [
    "step", "amount", "oldbalanceOrg", "oldbalanceDest"
]

feature_names = (
    numeric_columns +
    list(encoder.get_feature_names_out(["type"]))
)

# Use a reproducible test sample for SHAP
sample_size = min(1000, len(test))
sample = test.sample(n=sample_size, random_state=42)

sample_type = encoder.transform(
    sample[["type"]]
).toarray()

X_sample = np.hstack([
    sample[numeric_columns].values,
    sample_type
])

print("Loading XGBoost V1...")
model = joblib.load("ml/upi_xgboost_v1.pkl")

print("Creating SHAP TreeExplainer...")
explainer = shap.TreeExplainer(model)

print("Calculating SHAP values...")
shap_values = explainer.shap_values(X_sample)

if isinstance(shap_values, list):
    shap_values = shap_values[1]

expected_value = explainer.expected_value

if isinstance(expected_value, (list, np.ndarray)):
    expected_value = np.asarray(expected_value).flatten()[-1]

# Global feature importance
importance = np.abs(shap_values).mean(axis=0)

importance_df = pd.DataFrame({
    "Feature": feature_names,
    "MeanAbsoluteSHAP": importance
}).sort_values(
    "MeanAbsoluteSHAP", ascending=False
)

print("\nTOP 15 IMPORTANT FEATURES")
print(importance_df.head(15).to_string(index=False))

# Save global feature importance chart
plt.figure()
top = importance_df.head(15).sort_values(
    "MeanAbsoluteSHAP"
)

plt.barh(top["Feature"], top["MeanAbsoluteSHAP"])
plt.xlabel("Mean absolute SHAP value")
plt.title("XGBoost - Global Feature Importance")
plt.tight_layout()
plt.savefig("ml/shap_importance_xgboost.png", dpi=200)
plt.close()

# SHAP summary plot
shap.summary_plot(
    shap_values,
    X_sample,
    feature_names=feature_names,
    show=False,
    max_display=15
)

plt.tight_layout()
plt.savefig("ml/shap_summary_xgboost.png", dpi=200)
plt.close()

# Select the highest-scoring transaction in this sample
sample_probabilities = model.predict_proba(X_sample)[:, 1]
selected_index = int(np.argmax(sample_probabilities))

selected_row = sample.iloc[selected_index]
selected_values = shap_values[selected_index]

print("\nEXAMPLE SUSPICIOUS TRANSACTION")
print("Transaction type:", selected_row["type"])
print("Amount:", selected_row["amount"])
print("Actual fraud label:", int(selected_row["isFraud"]))
print(
    "Model fraud score:",
    round(float(sample_probabilities[selected_index]), 6)
)

contributions = pd.DataFrame({
    "Feature": feature_names,
    "SHAP_Value": selected_values
})

contributions["Absolute_SHAP"] = contributions[
    "SHAP_Value"
].abs()

contributions = contributions.sort_values(
    "Absolute_SHAP", ascending=False
)

print("\nTOP 10 FEATURE CONTRIBUTIONS")
print(
    contributions[
        ["Feature", "SHAP_Value"]
    ].head(10).to_string(index=False)
)

# Individual SHAP waterfall explanation
explanation = shap.Explanation(
    values=selected_values,
    base_values=expected_value,
    data=X_sample[selected_index],
    feature_names=feature_names
)

shap.plots.waterfall(
    explanation,
    max_display=15,
    show=False
)

plt.tight_layout()
plt.savefig("ml/shap_waterfall_xgboost.png", dpi=200)
plt.close()

print("\nSHAP EXPERIMENT COMPLETED!")
print("Generated files:")
print("1. ml/shap_importance_xgboost.png")
print("2. ml/shap_summary_xgboost.png")
print("3. ml/shap_waterfall_xgboost.png")
