import pandas as pd
import joblib
import shap
import matplotlib.pyplot as plt

DATASET = "dataset/PS_20174392719_1491204439457_log.csv"
MODEL = "ml/upi_fraud_model_v2.pkl"

print("Loading trained model...")
pipeline = joblib.load(MODEL)

print("Loading a small test sample...")
df = pd.read_csv(DATASET)
test = df[df["step"] > 378]

# Use a small sample to protect memory
sample = test.sample(n=1000, random_state=42)

features = [
    "step",
    "type",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest"
]

X = sample[features]

print("Preparing model features...")
preprocessor = pipeline.named_steps["preprocessor"]
classifier = pipeline.named_steps["classifier"]

X_transformed = preprocessor.transform(X)

feature_names = preprocessor.get_feature_names_out()

print("Calculating SHAP values...")
explainer = shap.TreeExplainer(classifier)

shap_values = explainer.shap_values(X_transformed)

# Support SHAP output formats across versions
if isinstance(shap_values, list):
    fraud_shap = shap_values[1]
elif len(shap_values.shape) == 3:
    fraud_shap = shap_values[:, :, 1]
else:
    fraud_shap = shap_values

print("\nGenerating feature importance plot...")

shap.summary_plot(
    fraud_shap,
    X_transformed,
    feature_names=feature_names,
    show=False
)

plt.tight_layout()
plt.savefig("ml/shap_summary.png", dpi=150)
plt.close()

print("\nSHAP analysis completed!")
print("Saved plot: ml/shap_summary.png")
