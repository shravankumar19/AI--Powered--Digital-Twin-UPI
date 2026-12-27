import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts";
import {
  ShieldCheck,
  Play,
  RotateCcw,
  AlertTriangle,
  Activity,
  Network,
  Zap,
  Lock,
  CheckCircle2,
  Target,
  Clock3,
  History,
  Radar,
  RefreshCw,
  Eye,
  XCircle,
  FlaskConical
} from "lucide-react";
import "./AdversarialTesting.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

const EXPERIMENT_SLUG = "adversarial-model-testing";

const probeDescriptions = {
  baseline: "Reference transaction used as the comparison baseline.",
  amount_minus_10_percent: "Transaction amount reduced by 10%.",
  amount_plus_10_percent: "Transaction amount increased by 10%.",
  sender_balance_minus_10_percent: "Sender balance reduced by 10%.",
  sender_balance_plus_10_percent: "Sender balance increased by 10%.",
  receiver_balance_minus_10_percent: "Receiver balance reduced by 10%.",
  receiver_balance_plus_10_percent: "Receiver balance increased by 10%.",
  cash_out_type: "Transaction type changed to CASH_OUT.",
  transfer_type: "Transaction type changed to TRANSFER."
};

const probeIcons = {
  baseline: ShieldCheck,
  amount_minus_10_percent: Activity,
  amount_plus_10_percent: Activity,
  sender_balance_minus_10_percent: Network,
  sender_balance_plus_10_percent: Network,
  receiver_balance_minus_10_percent: Zap,
  receiver_balance_plus_10_percent: Zap,
  cash_out_type: FlaskConical,
  transfer_type: FlaskConical
};

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    },
    ...options
  });

  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text };
  }

  if (!response.ok) {
    const message = data?.detail || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function formatProbability(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return `${(Number(value) * 100).toFixed(2)}%`;
}

function formatDelta(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }

  const percentage = Number(value) * 100;
  const sign = percentage > 0 ? "+" : "";
  return `${sign}${percentage.toFixed(2)} pp`;
}

function formatProbeName(value) {
  return String(value || "Unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getRunMetrics(run) {
  return run?.metrics || {};
}

function getRunScenarios(run) {
  return run?.results?.scenarios || [];
}

export default function AdversarialTesting() {
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [selectedProbe, setSelectedProbe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadHistory = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const data = await apiRequest("/research/runs?limit=100");
      const runs = (data.runs || []).filter(
        (run) => run.experiment_slug === EXPERIMENT_SLUG
      );

      setHistory(runs);

      if (!result && runs.length > 0) {
        const latest = runs.find((run) => run.status === "COMPLETED");
        if (latest) setResult(latest);
      }
    } catch (err) {
      setError(
        err.status === 401
          ? "Your login session has expired. Please sign in again."
          : err.status === 403
            ? "Adversarial testing requires an admin or fraud analyst account."
            : err.message || "Unable to load saved research runs."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [result]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const executeTest = async () => {
    if (running) return;

    setRunning(true);
    setError("");
    setNotice("");
    setResult(null);
    setSelectedProbe(null);

    try {
      const run = await apiRequest(
        `/research/experiments/${EXPERIMENT_SLUG}/run`,
        { method: "POST" }
      );

      setResult(run);

      if (run.status === "COMPLETED") {
        setNotice("Model robustness experiment completed and saved to the database.");
      } else {
        setNotice(`Research run status: ${run.status || "Unknown"}.`);
      }

      await loadHistory(true);
      setResult(run);
    } catch (err) {
      setError(
        err.status === 401
          ? "Your login session has expired. Please sign in again."
          : err.status === 403
            ? "You do not have permission to execute this experiment."
            : err.status === 422
              ? err.message
              : err.message || "Adversarial model testing failed."
      );

      await loadHistory(true);
    } finally {
      setRunning(false);
    }
  };

  const openRun = async (run) => {
    setError("");
    setNotice("");

    try {
      const detail = await apiRequest(`/research/runs/${run.id}`);
      setResult(detail);
      setSelectedProbe(null);
      setNotice(`Loaded saved research run #${detail.id}.`);
    } catch (err) {
      setError(err.message || "Unable to load research run details.");
    }
  };

  const resetView = () => {
    setResult(null);
    setSelectedProbe(null);
    setError("");
    setNotice("");
  };

  const metrics = getRunMetrics(result);
  const probes = getRunScenarios(result);

  const latestRisk = useMemo(() => {
    if (!result || !metrics.baseline_decision) return "Pending";
    return metrics.baseline_decision;
  }, [result, metrics.baseline_decision]);

  const completedCount = history.filter(
    (run) => run.status === "COMPLETED"
  ).length;

  const selectedProbeData = probes.find(
    (probe) => probe.scenario === selectedProbe
  );

  // All analysis below is derived from persisted backend probe results.
  const robustnessAnalysis = useMemo(() => {
    const perturbations = probes.filter(
      (probe) => probe.scenario !== "baseline"
    );
    if (!perturbations.length) return null;

    const chartData = perturbations.map((probe) => ({
      name: formatProbeName(probe.scenario),
      scenario: probe.scenario,
      absoluteChange: Math.abs(Number(probe.probability_delta || 0)) * 100
    }));

    const featureGroups = [
      { key: "amount", label: "Transaction amount" },
      { key: "sender_balance", label: "Sender balance" },
      { key: "receiver_balance", label: "Receiver balance" },
      { key: "type", label: "Transaction type" }
    ].map((group) => {
      const items = chartData.filter(
        (item) => item.scenario.startsWith(group.key)
      );
      return {
        ...group,
        maximumChange: items.length
          ? Math.max(...items.map((item) => item.absoluteChange))
          : 0,
        averageChange: items.length
          ? items.reduce((sum, item) => sum + item.absoluteChange, 0) / items.length
          : 0
      };
    }).sort((a, b) => b.maximumChange - a.maximumChange);

    const changedDecisions = perturbations.filter(
      (probe) => probe.decision_changed
    ).length;
    const stableDecisions = perturbations.length - changedDecisions;

    return {
      chartData,
      featureGroups,
      changedDecisions,
      stableDecisions,
      decisionStability: stableDecisions / perturbations.length * 100,
      largestChange: Math.max(...chartData.map((item) => item.absoluteChange)),
      mostSensitive: featureGroups[0]
    };
  }, [probes]);

  return (
    <div className="adv-page">
      <div className="adv-header">
        <div>
          <span className="adv-eyebrow">
            UPI TWIN / SECURITY & RESILIENCE
          </span>
          <h1>Adversarial Testing Lab</h1>
          <p>
            Evaluate production-model sensitivity using controlled synthetic
            transaction input perturbations and persistent research results.
          </p>
        </div>

        <div className="adv-status">
          <ShieldCheck size={17} />
          ISOLATED MODEL TESTING
        </div>
      </div>

      <div className="adv-notice">
        <div className="adv-notice-icon">
          <Lock size={22} />
        </div>
        <div>
          <strong>Controlled Synthetic Testing</strong>
          <p>
            The backend evaluates nine synthetic input probes through the
            production prediction function. No real payment network is
            accessed, and the experiment does not save transactions or
            generate notifications.
          </p>
        </div>
      </div>

      {error && (
        <div className="adv-warning" role="alert">
          <AlertTriangle size={18} />
          <p>{error}</p>
        </div>
      )}

      {notice && (
        <div className="adv-warning" role="status">
          <CheckCircle2 size={18} />
          <p>{notice}</p>
        </div>
      )}

      <div className="adv-metrics">
        <div className="adv-card">
          <div className="adv-card-top">
            <span>Model Probes</span>
            <Network className="blue" size={20} />
          </div>
          <h2>09</h2>
          <small>Controlled input variations</small>
        </div>

        <div className="adv-card">
          <div className="adv-card-top">
            <span>Saved Executions</span>
            <Activity className="purple" size={20} />
          </div>
          <h2>{history.length}</h2>
          <small>{completedCount} completed research runs</small>
        </div>

        <div className="adv-card">
          <div className="adv-card-top">
            <span>Baseline Decision</span>
            <AlertTriangle className="orange" size={20} />
          </div>
          <h2 className="adv-risk-value">{latestRisk}</h2>
          <small>Production prediction output</small>
        </div>

        <div className="adv-card">
          <div className="adv-card-top">
            <span>Test Engine</span>
            <Zap className="green" size={20} />
          </div>
          <h2>{running ? "Active" : loading ? "Loading" : "Ready"}</h2>
          <small>Backend model evaluation</small>
        </div>
      </div>

      <div className="adv-grid">
        <section className="adv-panel">
          <div className="adv-panel-title">
            <div>
              <span>MODEL ROBUSTNESS / TEST CONFIGURATION</span>
              <h2>Controlled Probe Suite</h2>
            </div>
            <Target size={23} />
          </div>

          <label className="adv-label">Nine model input probes</label>

          <div className="adv-scenario-list">
            {Object.entries(probeDescriptions).map(([name, description]) => {
              const Icon = probeIcons[name] || Activity;

              return (
                <button
                  key={name}
                  className={`adv-scenario ${
                    selectedProbe === name ? "selected" : ""
                  }`}
                  onClick={() => setSelectedProbe(name)}
                  disabled={running}
                >
                  <div className="adv-scenario-icon">
                    <Icon size={19} />
                  </div>
                  <div className="adv-scenario-text">
                    <strong>{formatProbeName(name)}</strong>
                    <span>{description}</span>
                  </div>
                  <div className="adv-radio">
                    {selectedProbe === name && <span />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="adv-warning">
            <Lock size={17} />
            <p>
              These are controlled feature perturbations, not proven fraud
              evasion attacks. Production thresholds are not modified.
            </p>
          </div>

          <div className="adv-actions">
            <button
              className="adv-run"
              onClick={executeTest}
              disabled={running || loading}
            >
              <Play size={17} />
              {running ? "Executing Model Tests..." : "Execute Model Test Suite"}
            </button>

            <button
              className="adv-reset"
              onClick={resetView}
              disabled={running}
            >
              <RotateCcw size={17} />
              Reset View
            </button>
          </div>
        </section>

        <section className="adv-panel">
          <div className="adv-panel-title">
            <div>
              <span>BLUE TEAM / MODEL RESPONSE ANALYSIS</span>
              <h2>Detection Intelligence</h2>
            </div>
            <Radar size={23} />
          </div>

          <div className={`adv-result ${running ? "scanning" : ""}`}>
            <div className={`adv-result-icon ${result ? "complete" : ""}`}>
              {running ? (
                <Radar size={34} />
              ) : result?.status === "COMPLETED" ? (
                <CheckCircle2 size={34} />
              ) : result?.status === "FAILED" ? (
                <XCircle size={34} />
              ) : (
                <ShieldCheck size={34} />
              )}
            </div>

            <h3>
              {running
                ? "Evaluating Production Model..."
                : result
                  ? `Research Run #${result.id} ${result.status || ""}`
                  : "Awaiting Model Test"}
            </h3>

            <p>
              {running
                ? "Executing controlled synthetic input probes against the backend prediction function."
                : result
                  ? "Displaying persisted model sensitivity measurements."
                  : "Execute the nine-probe suite to inspect actual model outputs."}
            </p>
          </div>

          {running && (
            <div className="adv-progress">
              <div className="adv-progress-track">
                <div className="adv-progress-fill" />
              </div>
              <span>Backend research execution in progress...</span>
            </div>
          )}

          {result && result.status === "COMPLETED" && (
            <div className="adv-result-details">
              <div className="adv-score-box">
                <span>Scenarios with probability change</span>
                <strong>
                  {metrics.scenarios_with_probability_change ?? "—"} / 8
                </strong>
                <div className="adv-score-track">
                  <div
                    style={{
                      width: `${
                        Math.min(
                          100,
                          ((metrics.scenarios_with_probability_change || 0) / 8) * 100
                        )
                      }%`
                    }}
                  />
                </div>
              </div>

              <div className="adv-detail-row">
                <span>Baseline fraud probability</span>
                <strong>{formatProbability(metrics.baseline_probability)}</strong>
              </div>
              <div className="adv-detail-row">
                <span>Baseline model decision</span>
                <strong>{metrics.baseline_decision || "—"}</strong>
              </div>
              <div className="adv-detail-row">
                <span>Decision changes</span>
                <strong>
                  {metrics.scenarios_with_decision_change ?? "—"}
                </strong>
              </div>
              <div className="adv-detail-row">
                <span>Maximum probability change</span>
                <strong>
                  {formatProbability(
                    metrics.maximum_absolute_probability_change
                  )}
                </strong>
              </div>
              <div className="adv-detail-row">
                <span>Probe count</span>
                <strong>{metrics.scenario_count ?? probes.length}</strong>
              </div>
              <div className="adv-detail-row">
                <span>Dataset source</span>
                <strong>{result.dataset_source || "Synthetic probes"}</strong>
              </div>
              <div className="adv-detail-row">
                <span>Execution time</span>
                <strong>{formatDate(result.completed_at || result.started_at)}</strong>
              </div>
            </div>
          )}

          {result && result.status === "FAILED" && (
            <div className="adv-warning">
              <XCircle size={18} />
              <p>{result.error_message || "The research run failed."}</p>
            </div>
          )}

          {!result && !running && (
            <div className="adv-empty">
              <Target size={22} />
              <span>Actual model metrics will appear here after execution.</span>
            </div>
          )}

          <div className="adv-footer">
            <span>Engine</span>
            <strong>Production Prediction Function</strong>
          </div>
        </section>
      </div>

      {result?.status === "COMPLETED" && probes.length > 0 && (
        <section className="adv-panel adv-history-panel">
          <div className="adv-panel-title">
            <div>
              <span>MODEL SENSITIVITY / PROBE RESULTS</span>
              <h2>Individual Probe Measurements</h2>
            </div>
            <Activity size={22} />
          </div>

          <div className="adv-history-list">
            {probes.map((probe) => {
              const Icon = probeIcons[probe.scenario] || Activity;

              return (
                <div className="adv-history-item" key={probe.scenario}>
                  <div className="adv-history-icon">
                    <Icon size={19} />
                  </div>
                  <div className="adv-history-info">
                    <strong>{formatProbeName(probe.scenario)}</strong>
                    <span>
                      {probe.decision || "No decision"} · Δ{" "}
                      {formatDelta(probe.probability_delta)}
                    </span>
                  </div>
                  <span className="adv-history-score">
                    {formatProbability(probe.fraud_probability)}
                  </span>
                  <span className={`adv-history-risk ${
                    probe.decision_changed ? "high" : "moderate"
                  }`}>
                    {probe.decision_changed ? "Changed" : "Stable"}
                  </span>
                </div>
              );
            })}
          </div>

          {selectedProbeData && (
            <div className="adv-warning">
              <Eye size={17} />
              <p>
                {formatProbeName(selectedProbeData.scenario)}: probability{" "}
                {formatProbability(selectedProbeData.fraud_probability)},
                risk {selectedProbeData.risk_percentage ?? "—"}%, decision{" "}
                {selectedProbeData.decision || "—"}.
              </p>
            </div>
          )}
        </section>
      )}

      {result?.status === "COMPLETED" && robustnessAnalysis && (
        <section className="adv-panel adv-robustness-panel">
          <div className="adv-panel-title">
            <div>
              <span>RESEARCH ANALYSIS / SAVED PROBE OUTPUTS</span>
              <h2>Model Robustness Analysis</h2>
            </div>
            <Radar size={22} />
          </div>

          <div className="adv-robustness-summary">
            <div className="adv-robustness-stat">
              <span>Decision stability</span>
              <strong>{robustnessAnalysis.decisionStability.toFixed(1)}%</strong>
              <small>{robustnessAnalysis.stableDecisions} of 8 decisions unchanged</small>
            </div>
            <div className="adv-robustness-stat">
              <span>Decision changes</span>
              <strong>{robustnessAnalysis.changedDecisions}</strong>
              <small>Non-baseline probes changing the decision</small>
            </div>
            <div className="adv-robustness-stat">
              <span>Largest probability movement</span>
              <strong>{robustnessAnalysis.largestChange.toFixed(2)} pp</strong>
              <small>Absolute change from baseline</small>
            </div>
          </div>

          <div className="adv-robustness-subtitle">
            <strong>Probability sensitivity by probe</strong>
            <span>Absolute probability change · percentage points</span>
          </div>
          <div className="adv-robustness-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={robustnessAnalysis.chartData}
                margin={{ top: 12, right: 18, left: 8, bottom: 70 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9eef5" />
                <XAxis
                  dataKey="name"
                  angle={-32}
                  textAnchor="end"
                  interval={0}
                  height={88}
                  tick={{ fill: "#71839a", fontSize: 10 }}
                />
                <YAxis
                  tick={{ fill: "#71839a", fontSize: 10 }}
                  tickFormatter={(value) => `${value.toFixed(0)} pp`}
                />
                <Tooltip
                  formatter={(value) => [
                    `${Number(value).toFixed(4)} pp`,
                    "Absolute probability change"
                  ]}
                />
                <Bar
                  dataKey="absoluteChange"
                  name="Absolute probability change"
                  fill="#4388d0"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="adv-feature-ranking">
            <div className="adv-robustness-subtitle">
              <strong>Feature sensitivity ranking</strong>
              <span>Ranked by maximum observed absolute change</span>
            </div>
            {robustnessAnalysis.featureGroups.map((group, index) => (
              <div className="adv-feature-row" key={group.key}>
                <div className="adv-feature-heading">
                  <span><b>{index + 1}.</b> {group.label}</span>
                  <strong>{group.maximumChange.toFixed(4)} pp max</strong>
                </div>
                <div className="adv-feature-track">
                  <div style={{
                    width: `${robustnessAnalysis.largestChange > 0
                      ? group.maximumChange / robustnessAnalysis.largestChange * 100
                      : 0}%`
                  }} />
                </div>
                <small>
                  Mean absolute change: {group.averageChange.toFixed(4)} pp
                </small>
              </div>
            ))}
          </div>

          <div className="adv-robustness-interpretation">
            <ShieldCheck size={18} />
            <p>
              <strong>Research interpretation:</strong> The largest observed
              sensitivity was in {robustnessAnalysis.mostSensitive?.label || "the tested inputs"}.
              {" "}{robustnessAnalysis.changedDecisions} of 8 perturbations
              changed the model decision. This controlled sensitivity result
              does not establish real-world fraud evasion or a security guarantee.
            </p>
          </div>
        </section>
      )}

      <section className="adv-panel adv-history-panel">
        <div className="adv-panel-title">
          <div>
            <span>PERSISTENT DATABASE ACTIVITY</span>
            <h2>Research Execution History</h2>
          </div>
          <History size={22} />
        </div>

        <div className="adv-actions">
          <button
            className="adv-reset"
            onClick={() => loadHistory(true)}
            disabled={refreshing || running}
          >
            <RefreshCw size={16} />
            {refreshing ? "Refreshing..." : "Refresh History"}
          </button>
        </div>

        {loading ? (
          <div className="adv-history-empty">
            <Clock3 size={23} />
            <strong>Loading saved research runs...</strong>
          </div>
        ) : history.length === 0 ? (
          <div className="adv-history-empty">
            <Clock3 size={23} />
            <strong>No saved adversarial runs yet</strong>
            <p>Execute the model test suite to create a persistent research record.</p>
          </div>
        ) : (
          <div className="adv-history-list">
            {history.map((item) => {
              const itemMetrics = getRunMetrics(item);

              return (
                <button
                  className="adv-history-item"
                  key={item.id}
                  onClick={() => openRun(item)}
                  disabled={running}
                  type="button"
                >
                  <div className="adv-history-icon">
                    <ShieldCheck size={19} />
                  </div>
                  <div className="adv-history-info">
                    <strong>Research Run #{item.id}</strong>
                    <span>
                      {formatDate(item.started_at)} ·{" "}
                      {itemMetrics.scenario_count ?? "—"} probes
                    </span>
                  </div>
                  <span className="adv-history-score">
                    {item.status || "Unknown"}
                  </span>
                  <span className={`adv-history-risk ${
                    item.status === "COMPLETED" ? "moderate" : "high"
                  }`}>
                    {item.status || "Unknown"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="adv-selected-note">
        <FlaskConical size={19} />
        <span>
          Research method: <strong>Controlled synthetic input sensitivity analysis</strong>
        </span>
      </div>
    </div>
  );
}
