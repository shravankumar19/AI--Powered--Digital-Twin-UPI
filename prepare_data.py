import pandas as pd

path = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading dataset...")
df = pd.read_csv(path)

print("\nDataset shape:", df.shape)

print("\nTransaction types:")
print(df["type"].value_counts())

print("\nFraud by transaction type:")
print(pd.crosstab(df["type"], df["isFraud"]))

print("\nMissing values:")
print(df.isnull().sum())

print("\nFraud transaction amount summary:")
print(df[df["isFraud"] == 1]["amount"].describe())

print("\nData inspection complete!")
