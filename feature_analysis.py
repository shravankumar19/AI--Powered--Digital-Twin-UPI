import pandas as pd

path = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading transaction data...")
df = pd.read_csv(path)

# Create transaction behaviour features
df["origin_balance_change"] = (
    df["oldbalanceOrg"] - df["newbalanceOrig"]
)

df["destination_balance_change"] = (
    df["newbalanceDest"] - df["oldbalanceDest"]
)

df["origin_error"] = (
    df["oldbalanceOrg"] - df["amount"] - df["newbalanceOrig"]
)

print("\nAverage transaction amount by class:")
print(df.groupby("isFraud")["amount"].mean())

print("\nAverage origin balance change by class:")
print(df.groupby("isFraud")["origin_balance_change"].mean())

print("\nAverage destination balance change by class:")
print(df.groupby("isFraud")["destination_balance_change"].mean())

print("\nTransaction type and fraud:")
print(pd.crosstab(df["type"], df["isFraud"]))

print("\nFeature analysis completed!")
