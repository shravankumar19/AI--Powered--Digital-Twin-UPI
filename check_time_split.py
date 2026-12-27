import pandas as pd

path = "dataset/PS_20174392719_1491204439457_log.csv"

df = pd.read_csv(path, usecols=["step", "isFraud"])

print("Earliest step:", df["step"].min())
print("Latest step:", df["step"].max())

print("\nTransactions by time period:")
print(
    df.groupby(pd.cut(df["step"], bins=5, duplicates="drop"))
      ["isFraud"]
      .agg(["count", "sum", "mean"])
)

print("\nTime inspection completed!")
