from pathlib import Path
from datetime import datetime
import shutil

ROOT = Path(__file__).resolve().parent
MAIN = ROOT / "backend" / "main.py"
ENGINE = ROOT / "backend" / "research_engine.py"

main_text = MAIN.read_text()
engine_text = ENGINE.read_text()

import_marker = """    run_concept_drift_evaluation,
    run_adversarial_model_testing,
)"""
route_marker = "# RESILIENCE LAB API"

if main_text.count(import_marker) != 1:
    raise SystemExit("STOP: Import marker mismatch.")
if main_text.count(route_marker) != 1:
    raise SystemExit("STOP: Route marker mismatch.")
if "run_scenario_drift_evaluation" in main_text:
    raise SystemExit("STOP: Scenario import already exists.")
if "def run_scenario_drift_evaluation(" in engine_text:
    raise SystemExit("STOP: Scenario engine already exists.")

timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
for path in (MAIN, ENGINE):
    backup = path.with_name(
        path.name + f".before_scenario_drift_{timestamp}.bak"
    )
    shutil.copy2(path, backup)
    print("BACKUP:", backup.name)

engine_addition = r'''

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
'''

main_import = """    run_concept_drift_evaluation,
    run_adversarial_model_testing,
    run_scenario_drift_evaluation,
)"""

routes = r'''
# SCENARIO-AWARE DRIFT MONITOR API

@app.post("/drift-monitor/scenario-analysis")
def analyze_scenario_drift_monitor(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    role = current_user["role"]
    if role in ("admin", "fraud_analyst"):
        transactions = get_all_transactions()
        scope = "platform_scenario"
    else:
        transactions = get_user_transactions(
            current_user["id"], limit=500
        )
        scope = "personal_scenario"

    try:
        metrics, results = run_scenario_drift_evaluation(
            transactions, min_samples=10
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    maximum_psi = metrics["maximum_psi"]
    if maximum_psi is None:
        assessment = "INSUFFICIENT_DATA"
    elif maximum_psi < 0.10:
        assessment = "LOW"
    elif maximum_psi < 0.25:
        assessment = "MODERATE"
    else:
        assessment = "HIGH"

    metrics["overall_assessment"] = assessment
    metrics["assessment_basis"] = (
        "Heuristic PSI bands; these are distribution indicators, "
        "not measures of fraud detection accuracy."
    )

    saved_run = save_drift_monitor_run(
        user_id=current_user["id"],
        scope=scope,
        status=assessment,
        metrics=metrics,
        results=results,
    )
    return {"status": "success", "analysis": saved_run}


@app.get("/drift-monitor/scenario-history")
def scenario_drift_monitor_history(
    limit: int = 20,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    scope = (
        "platform_scenario"
        if current_user["role"] in ("admin", "fraud_analyst")
        else "personal_scenario"
    )
    runs = get_drift_monitor_runs(
        user_id=current_user["id"],
        scope=scope,
        limit=limit,
    )
    return {
        "status": "success",
        "total_count": len(runs),
        "runs": runs,
    }


'''

engine_text += engine_addition
main_text = main_text.replace(import_marker, main_import, 1)
main_text = main_text.replace(
    route_marker, routes + route_marker, 1
)

ENGINE.write_text(engine_text)
MAIN.write_text(main_text)

print("PATCH APPLIED")
print("Scenario-aware PSI/KS engine and endpoints added.")
print("Chronological endpoints and database schema unchanged.")
