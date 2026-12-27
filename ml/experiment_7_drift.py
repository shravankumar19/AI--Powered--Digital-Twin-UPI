
import pandas as pd
from river import drift

PATH = "dataset/PS_20174392719_1491204439457_log.csv"

print("Loading PaySim data...")

df = pd.read_csv(PATH, usecols=["step", "isFraud"])

# Aggregate into 25-step time windows
df["window"] = ((df["step"] - 1) // 25) + 1

summary = df.groupby("window").agg(
    transactions=("isFraud", "count"),
    fraud_cases=("isFraud", "sum")
)

summary["fraud_rate"] = (
    summary["fraud_cases"] / summary["transactions"]
)

print("\nFRAUD RATE BY 25-STEP WINDOW")
print(summary)

# Monitor aggregated fraud rates
detector = drift.ADWIN()
detections = []

print("\nADWIN monitoring...")

for window, row in summary.iterrows():
    detector.update(float(row["fraud_rate"]))

    if detector.drift_detected:
        detections.append(window)
        print(
            f"Potential drift at window {window}, "
            f"steps {(window - 1) * 25 + 1}-{window * 25}"
        )

print("\nTotal monitoring windows:", len(summary))
print("Potential drift detections:", len(detections))
print("Detected windows:", detections)

print("\nExperiment 7 validation completed!")
