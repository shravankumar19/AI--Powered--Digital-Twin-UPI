import pandas as pd
from pathlib import Path

DATASET_PATH = Path("dataset/PS_20174392719_1491204439457_log.csv")

print("\n========== UPI TWIN: PAYSim DATASET INSPECTION ==========\n")

if not DATASET_PATH.exists():
    raise FileNotFoundError(f"Dataset not found: {DATASET_PATH}")

df = pd.read_csv(DATASET_PATH, nrows=10000)

print("1. SAMPLE ROWS")
print(df.head())

print("\n2. COLUMN NAMES")
print(df.columns.tolist())

print("\n3. SAMPLE DATA SHAPE")
print(df.shape)

print("\n4. MISSING VALUES")
print(df.isnull().sum())

print("\n5. DATA TYPES")
print(df.dtypes)

print("\n6. FRAUD DISTRIBUTION")
print(df["isFraud"].value_counts())

print("\n========== INSPECTION COMPLETE ==========\n")
