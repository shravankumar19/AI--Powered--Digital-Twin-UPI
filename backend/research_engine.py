
import numpy as np
import pandas as pd


def _prepare_frame(transactions):
    """Prepare saved transactions without modifying the source records."""
    frame = pd.DataFrame(transactions).copy()

    required = [
        "transaction_id",
        "amount",
        "risk_percentage",
        "transaction_type",
        "timestamp",
    ]

    missing = [column for column in required if column not in frame.columns]
    if missing:
        raise ValueError(
            f"Dataset is missing required columns: {', '.join(missing)}"
        )

    frame["amount"] = pd.to_numeric(
        frame["amount"], errors="coerce"
    )
    frame["risk_percentage"] = pd.to_numeric(
        frame["risk_percentage"], errors="coerce"
    )
    frame["timestamp"] = pd.to_datetime(
        frame["timestamp"], errors="coerce", utc=True
    )

    frame = frame.replace([np.inf, -np.inf], np.nan)
    return frame


def run_tal_adaptive_learning(transactions):
    """
    Research-only adaptive threshold evaluation.
    This does not retrain the production model or change its thresholds.
    """
    frame = _prepare_frame(transactions)
    frame = frame.dropna(
        subset=["timestamp", "risk_percentage"]
    ).sort_values("timestamp")

    if len(frame) < 40:
        raise ValueError(
            "TAL requires at least 40 valid chronological risk observations."
        )

    split = int(len(frame) * 0.70)
    baseline = frame.iloc[:split]
    evaluation = frame.iloc[split:]

    adaptive_threshold = float(
        baseline["risk_percentage"].quantile(0.95)
    )

    evaluation_risks = evaluation["risk_percentage"]
    flagged = evaluation_risks >= adaptive_threshold

    baseline_mean = float(baseline["risk_percentage"].mean())
    evaluation_mean = float(evaluation_risks.mean())

    metrics = {
        "observations": int(len(frame)),
        "baseline_observations": int(len(baseline)),
        "evaluation_observations": int(len(evaluation)),
        "adaptive_threshold": round(adaptive_threshold, 4),
        "baseline_average_risk": round(baseline_mean, 4),
        "evaluation_average_risk": round(evaluation_mean, 4),
        "evaluation_threshold_exceedances": int(flagged.sum()),
        "evaluation_exceedance_percentage": round(
            float(flagged.mean() * 100), 2
        ),
        "average_risk_change": round(
            evaluation_mean - baseline_mean, 4
        ),
    }

    results = {
        "method": "Chronological 70/30 split with baseline 95th-percentile threshold",
        "threshold_basis": "Training-period risk-score distribution only",
        "evaluation_period": {
            "start": evaluation["timestamp"].min().isoformat(),
            "end": evaluation["timestamp"].max().isoformat(),
        },
        "baseline_period": {
            "start": baseline["timestamp"].min().isoformat(),
            "end": baseline["timestamp"].max().isoformat(),
        },
        "interpretation": [
            "This is an adaptive threshold research evaluation, not supervised model retraining.",
            "Threshold exceedances are risk-score observations, not confirmed fraud.",
            "Production REVIEW_THRESHOLD and BLOCK_THRESHOLD remain unchanged.",
        ],
    }

    return metrics, results


def run_transaction_anomaly_detection(transactions):
    """Run deterministic Isolation Forest on stored transaction features."""
    from sklearn.ensemble import IsolationForest

    frame = _prepare_frame(transactions)

    frame = frame.dropna(
        subset=["amount", "risk_percentage", "transaction_type"]
    ).copy()

    if len(frame) < 20:
        raise ValueError(
            "Isolation Forest requires at least 20 valid transactions."
        )

    frame["log_amount"] = np.log1p(
        frame["amount"].clip(lower=0)
    )

    type_features = pd.get_dummies(
        frame["transaction_type"].fillna("UNKNOWN"),
        prefix="type",
        dtype=float,
    )

    features = pd.concat(
        [
            frame[["log_amount", "risk_percentage"]].reset_index(drop=True),
            type_features.reset_index(drop=True),
        ],
        axis=1,
    )

    features = features.replace(
        [np.inf, -np.inf], np.nan
    ).fillna(0)

    detector = IsolationForest(
        n_estimators=200,
        contamination="auto",
        random_state=42,
        n_jobs=-1,
    )

    predictions = detector.fit_predict(features)
    anomaly_scores = detector.decision_function(features)

    frame["anomaly_flag"] = predictions == -1
    frame["anomaly_score"] = anomaly_scores

    anomalies = frame[frame["anomaly_flag"]].copy()
    anomalies = anomalies.sort_values("anomaly_score")

    metrics = {
        "transactions_analysed": int(len(frame)),
        "anomaly_count": int(len(anomalies)),
        "anomaly_percentage": round(
            float(len(anomalies) / len(frame) * 100), 2
        ),
        "normal_count": int((predictions == 1).sum()),
        "feature_count": int(features.shape[1]),
    }

    sample_columns = [
        "transaction_id",
        "transaction_type",
        "amount",
        "risk_percentage",
        "anomaly_score",
    ]

    samples = anomalies[sample_columns].head(25).replace(
        {np.nan: None}
    ).to_dict(orient="records")

    results = {
        "algorithm": "Isolation Forest",
        "parameters": {
            "n_estimators": 200,
            "contamination": "auto",
            "random_state": 42,
            "features": list(features.columns),
        },
        "top_anomalies": samples,
        "interpretation": [
            "Anomalies are records that differ from the learned feature distribution.",
            "An anomaly is not proof of fraud or malicious activity.",
            "No ground-truth fraud labels were available for accuracy evaluation.",
        ],
    }

    return metrics, results


def _calculate_psi(reference, comparison):
    """Calculate PSI using reference-distribution quantile bins."""
    reference = np.asarray(reference, dtype=float)
    comparison = np.asarray(comparison, dtype=float)

    quantiles = np.linspace(0, 1, 11)
    edges = np.unique(np.quantile(reference, quantiles))

    if len(edges) < 2:
        return 0.0

    edges[0] = -np.inf
    edges[-1] = np.inf

    reference_counts, _ = np.histogram(reference, bins=edges)
    comparison_counts, _ = np.histogram(comparison, bins=edges)

    reference_pct = reference_counts / max(len(reference), 1)
    comparison_pct = comparison_counts / max(len(comparison), 1)

    epsilon = 1e-6
    reference_pct = np.clip(reference_pct, epsilon, None)
    comparison_pct = np.clip(comparison_pct, epsilon, None)

    return float(
        np.sum(
            (comparison_pct - reference_pct)
            * np.log(comparison_pct / reference_pct)
        )
    )


def run_concept_drift_evaluation(transactions):
    """Compare chronological transaction windows using PSI and KS tests."""
    from scipy.stats import ks_2samp

    frame = _prepare_frame(transactions)

    frame = frame.dropna(
        subset=["timestamp", "amount", "risk_percentage"]
    ).sort_values("timestamp")

    if len(frame) < 40:
        raise ValueError(
            "Drift evaluation requires at least 40 valid chronological transactions."
        )

    split = len(frame) // 2
    reference = frame.iloc[:split]
    comparison = frame.iloc[split:]

    feature_results = {}

    for feature in ["amount", "risk_percentage"]:
        reference_values = reference[feature].to_numpy(dtype=float)
        comparison_values = comparison[feature].to_numpy(dtype=float)

        psi = _calculate_psi(
            reference_values, comparison_values
        )

        ks_result = ks_2samp(
            reference_values,
            comparison_values,
            alternative="two-sided",
            method="auto",
        )

        feature_results[feature] = {
            "psi": round(psi, 6),
            "ks_statistic": round(float(ks_result.statistic), 6),
            "ks_p_value": round(float(ks_result.pvalue), 8),
            "reference_mean": round(
                float(np.mean(reference_values)), 4
            ),
            "comparison_mean": round(
                float(np.mean(comparison_values)), 4
            ),
        }

    metrics = {
        "valid_observations": int(len(frame)),
        "reference_window_rows": int(len(reference)),
        "comparison_window_rows": int(len(comparison)),
        "amount_psi": feature_results["amount"]["psi"],
        "risk_psi": feature_results["risk_percentage"]["psi"],
        "amount_ks_p_value": feature_results["amount"]["ks_p_value"],
        "risk_ks_p_value": feature_results["risk_percentage"]["ks_p_value"],
    }

    results = {
        "method": "Chronological first-half versus second-half comparison",
        "reference_window": {
            "start": reference["timestamp"].min().isoformat(),
            "end": reference["timestamp"].max().isoformat(),
        },
        "comparison_window": {
            "start": comparison["timestamp"].min().isoformat(),
            "end": comparison["timestamp"].max().isoformat(),
        },
        "features": feature_results,
        "interpretation": [
            "PSI and KS tests measure changes in observed feature distributions.",
            "A low KS p-value is evidence against equal distributions under the test assumptions.",
            "Distribution drift is not proof of label-based concept drift or model degradation.",
            "No verified fraud labels were available for predictive performance evaluation.",
        ],
    }

    return metrics, results


def run_adversarial_model_testing(predict_function):
    """
    Probe the real prediction function with controlled synthetic inputs.
    This function does not persist transactions or create notifications.
    """
    baseline = {
        "amount": 1000.0,
        "merchant": "Research Synthetic Merchant",
        "transaction_type": "PAYMENT",
        "step": 100,
        "oldbalance_org": 10000.0,
        "oldbalance_dest": 5000.0,
    }

    scenarios = [
        ("baseline", {}),
        ("amount_minus_10_percent", {"amount": 900.0}),
        ("amount_plus_10_percent", {"amount": 1100.0}),
        ("sender_balance_minus_10_percent", {"oldbalance_org": 9000.0}),
        ("sender_balance_plus_10_percent", {"oldbalance_org": 11000.0}),
        ("receiver_balance_minus_10_percent", {"oldbalance_dest": 4500.0}),
        ("receiver_balance_plus_10_percent", {"oldbalance_dest": 5500.0}),
        ("cash_out_type", {"transaction_type": "CASH_OUT"}),
        ("transfer_type", {"transaction_type": "TRANSFER"}),
    ]

    outputs = []
    baseline_probability = None
    baseline_decision = None

    for name, changes in scenarios:
        inputs = {**baseline, **changes}
        prediction = predict_function(**inputs)

        probability = float(prediction["fraud_probability"])

        if name == "baseline":
            baseline_probability = probability
            baseline_decision = prediction["decision"]

        outputs.append({
            "scenario": name,
            "input_changes": changes,
            "fraud_probability": round(probability, 6),
            "risk_percentage": round(
                float(prediction["risk_percentage"]), 4
            ),
            "decision": prediction["decision"],
            "probability_delta": (
                round(probability - baseline_probability, 6)
                if baseline_probability is not None else 0.0
            ),
            "decision_changed": (
                prediction["decision"] != baseline_decision
                if baseline_decision is not None else False
            ),
        })

    non_baseline = outputs[1:]

    metrics = {
        "scenario_count": int(len(outputs)),
        "baseline_probability": baseline_probability,
        "baseline_decision": baseline_decision,
        "scenarios_with_probability_change": sum(
            item["probability_delta"] != 0
            for item in non_baseline
        ),
        "scenarios_with_decision_change": sum(
            item["decision_changed"]
            for item in non_baseline
        ),
        "maximum_absolute_probability_change": round(
            max(
                abs(item["probability_delta"])
                for item in non_baseline
            ),
            6,
        ),
    }

    results = {
        "model": "Production prediction function",
        "scenarios": outputs,
        "interpretation": [
            "These are controlled synthetic input probes, not historical transaction replays.",
            "Probability sensitivity does not establish successful fraud evasion.",
            "No transactions, investigations or notifications are created by this experiment.",
            "Production risk thresholds are not modified.",
        ],
    }

    return metrics, results


def run_scenario_drift_evaluation(transactions, min_samples=10):
    """Compare NORMAL, FRAUD and MIXED simulation scenarios."""
    from scipy.stats import ks_2samp

    frame = _prepare_frame(transactions)

    if "simulation_scenario" not in frame.columns:
        raise ValueError(
            "Dataset does not contain simulation_scenario."
        )
    if "decision" not in frame.columns:
        raise ValueError("Dataset is missing decision.")

    allowed = ["NORMAL", "FRAUD", "MIXED"]
    frame["simulation_scenario"] = (
        frame["simulation_scenario"].astype(str).str.upper().str.strip()
    )
    frame["decision"] = (
        frame["decision"].astype(str).str.upper().str.strip()
    )
    frame["amount"] = pd.to_numeric(frame["amount"], errors="coerce")
    frame["risk_percentage"] = pd.to_numeric(
        frame["risk_percentage"], errors="coerce"
    )
    frame = frame.replace([np.inf, -np.inf], np.nan)

    scenario_counts = {}
    scenario_details = {}
    valid_frames = {}

    for scenario in allowed:
        subset = frame[
            frame["simulation_scenario"] == scenario
        ].copy()
        valid = subset.dropna(
            subset=["amount", "risk_percentage"]
        )
        scenario_counts[scenario] = int(len(subset))
        valid_frames[scenario] = valid

        decisions = {
            decision: int((subset["decision"] == decision).sum())
            for decision in ["APPROVE", "REVIEW", "BLOCK"]
        }

        scenario_details[scenario] = {
            "total_transactions": int(len(subset)),
            "valid_feature_observations": int(len(valid)),
            "decision_distribution": decisions,
            "feature_summary": {},
        }

        for feature in ["amount", "risk_percentage"]:
            values = valid[feature].to_numpy(dtype=float)
            scenario_details[scenario]["feature_summary"][feature] = (
                {
                    "mean": round(float(np.mean(values)), 4),
                    "median": round(float(np.median(values)), 4),
                    "minimum": round(float(np.min(values)), 4),
                    "maximum": round(float(np.max(values)), 4),
                }
                if len(values) else None
            )

    pairs = [
        ("NORMAL", "FRAUD"),
        ("NORMAL", "MIXED"),
        ("FRAUD", "MIXED"),
    ]
    comparisons = []

    for reference_name, comparison_name in pairs:
        reference = valid_frames[reference_name]
        comparison = valid_frames[comparison_name]

        pair = {
            "reference_scenario": reference_name,
            "comparison_scenario": comparison_name,
            "reference_count": int(len(reference)),
            "comparison_count": int(len(comparison)),
            "status": "COMPLETED",
            "features": {},
        }

        if len(reference) < min_samples or len(comparison) < min_samples:
            pair["status"] = "INSUFFICIENT_SAMPLES"
            pair["message"] = (
                f"At least {min_samples} valid observations "
                "are required in each scenario."
            )
            comparisons.append(pair)
            continue

        for feature in ["amount", "risk_percentage"]:
            ref_values = reference[feature].to_numpy(dtype=float)
            comp_values = comparison[feature].to_numpy(dtype=float)

            psi = _calculate_psi(ref_values, comp_values)
            ks = ks_2samp(
                ref_values, comp_values,
                alternative="two-sided", method="auto"
            )

            pair["features"][feature] = {
                "psi": round(float(psi), 6),
                "ks_statistic": round(float(ks.statistic), 6),
                "ks_p_value": round(float(ks.pvalue), 8),
                "reference_mean": round(float(np.mean(ref_values)), 4),
                "comparison_mean": round(float(np.mean(comp_values)), 4),
            }

        comparisons.append(pair)

    completed = [
        item for item in comparisons
        if item["status"] == "COMPLETED"
    ]
    all_psi = [
        result["psi"]
        for item in completed
        for result in item["features"].values()
    ]

    metrics = {
        "analysis_type": "SCENARIO_AWARE",
        "scenario_counts": scenario_counts,
        "total_labeled_scenario_transactions": int(
            sum(scenario_counts.values())
        ),
        "minimum_samples_per_scenario": int(min_samples),
        "completed_comparisons": len(completed),
        "total_comparisons": len(pairs),
        "maximum_psi": max(all_psi) if all_psi else None,
    }

    results = {
        "method": (
            "Pairwise scenario comparison using reference-scenario "
            "quantile-bin PSI and two-sample KS tests."
        ),
        "excluded_scenario": "UNSPECIFIED",
        "scenarios": scenario_details,
        "comparisons": comparisons,
        "interpretation": [
            "Scenario labels are simulation categories, not verified real-world fraud ground-truth labels.",
            "UNSPECIFIED historical transactions are excluded.",
            "PSI measures differences in observed feature distributions using reference-scenario quantile bins.",
            "KS tests compare empirical distributions; p-values depend on test assumptions and sample characteristics.",
            "Distribution differences do not establish fraud detection accuracy, real-world fraud rates, concept drift or model degradation.",
            "Decision counts describe model decisions, not confirmed fraud outcomes.",
            "This analysis is read-only and does not retrain or modify the production model.",
        ],
    }
    return metrics, results
