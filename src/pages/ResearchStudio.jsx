import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlaskConical, Activity, Database, Play, RotateCcw,
  CheckCircle2, Clock, Target, Lightbulb, Microscope,
  History, Layers3, FileSearch, ArrowRight, Beaker,
  ChartNoAxesCombined, RefreshCw, AlertTriangle,
  Eye, XCircle, ShieldCheck
} from "lucide-react";
import "./ResearchStudio.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

const researchConcepts = [
  {
    slug: "tal-adaptive-learning",
    name: "TAL Adaptive Learning",
    category: "AI Research",
    objective: "Explore adaptive learning for changing transaction behaviour.",
    hypothesis: "Adaptive learning may help a model respond to transaction distribution changes.",
    methodology: "Requires implementation of an adaptive learning algorithm.",
    status: "PLANNED"
  },
  {
    slug: "fraud-pattern-analysis",
    name: "Fraud Pattern Analysis",
    category: "Transaction Intelligence",
    objective: "Explore transaction amounts, types and stored AI risk decisions to identify patterns in the available dataset.",
    hypothesis: "Transaction characteristics and model-generated risk scores may exhibit measurable distribution patterns.",
    methodology: "Descriptive statistical analysis of persisted SQLite transactions. Amount outliers are identified using the interquartile range (IQR).",
    status: "ACTIVE"
  },
  {
    slug: "transaction-anomaly-detection",
    name: "Transaction Anomaly Detection",
    category: "Anomaly Detection",
    objective: "Explore methods for identifying transactions that differ from normal behaviour.",
    hypothesis: "Unusual transaction characteristics may be useful indicators for anomaly detection.",
    methodology: "Requires implementation and evaluation of an anomaly detection method.",
    status: "PLANNED"
  },
  {
    slug: "concept-drift-evaluation",
    name: "Concept Drift Evaluation",
    category: "Model Testing",
    objective: "Study how changes in transaction distributions can affect model reliability.",
    hypothesis: "Monitoring feature distribution changes may help identify potential model drift.",
    methodology: "Requires time-windowed dataset comparison and drift measurements.",
    status: "PLANNED"
  },
  {
    slug: "adversarial-model-testing",
    name: "Adversarial Model Testing",
    category: "Security Research",
    objective: "Explore model robustness under manipulated or unusual inputs.",
    hypothesis: "Testing unusual input patterns may reveal weaknesses in model behaviour.",
    methodology: "Requires a controlled adversarial testing framework.",
    status: "PLANNED"
  }
];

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
    const message =
      data?.detail ||
      `Request failed with status ${response.status}`;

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

function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number)
    ? number.toLocaleString(undefined, {
        maximumFractionDigits: decimals
      })
    : "—";
}

function statusLabel(status) {
  return String(status || "UNKNOWN").replaceAll("_", " ");
}

function StatusPill({ status }) {
  const normalized = String(status || "").toUpperCase();

  const className =
    normalized === "COMPLETED" || normalized === "ACTIVE"
      ? "success"
      : normalized === "RUNNING"
        ? "running"
        : normalized === "FAILED"
          ? "failed"
          : "planned";

  return (
    <span className={`rs-status ${className}`}>
      {statusLabel(status)}
    </span>
  );
}

function MetricCard({ label, value, note }) {
  return (
    <div className="rs-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

function Distribution({ title, data }) {
  const entries = Object.entries(data || {});
  const total = entries.reduce(
    (sum, [, value]) => sum + Number(value || 0),
    0
  );

  return (
    <div className="rs-distribution">
      <h4>{title}</h4>
      {entries.length === 0 ? (
        <p className="rs-muted">No distribution data available.</p>
      ) : (
        entries.map(([name, value]) => (
          <div className="rs-distribution-row" key={name}>
            <div className="rs-distribution-label">
              <span>{name}</span>
              <strong>{formatNumber(value, 0)}</strong>
            </div>
            <div className="rs-bar-track">
              <div
                className="rs-bar-fill"
                style={{
                  width: `${total ? (Number(value) / total) * 100 : 0}%`
                }}
              />
            </div>
          </div>
        ))
      )}
    </div>
  );
}


function researchResultLabel(value) {
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ReadableResultValue({ value }) {
  if (value === null || value === undefined || value === "") {
    return <span className="rs-readable-empty">Not available</span>;
  }

  if (Array.isArray(value)) {
    if (!value.length) {
      return <span className="rs-readable-empty">No items recorded</span>;
    }

    return (
      <ul className="rs-readable-list">
        {value.map((item, index) => (
          <li key={index}>
            {typeof item === "object" && item !== null
              ? <ReadableResultValue value={item} />
              : String(item)}
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value);

    if (!entries.length) {
      return <span className="rs-readable-empty">No details recorded</span>;
    }

    return (
      <div className="rs-readable-object">
        {entries.map(([key, item]) => (
          <div className="rs-readable-field" key={key}>
            <span className="rs-readable-label">{researchResultLabel(key)}</span>
            <div className="rs-readable-value">
              <ReadableResultValue value={item} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (typeof value === "boolean") {
    return <span>{value ? "Yes" : "No"}</span>;
  }

  if (typeof value === "number") {
    return <span>{Number.isInteger(value) ? value.toLocaleString() : value.toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>;
  }

  if (typeof value === "string") {
    const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

    if (datePattern.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        return <span>{date.toLocaleString()}</span>;
      }
    }

    return <span>{value}</span>;
  }

  return <span>{String(value)}</span>;
}

export default function ResearchStudio() {
  const [experimentsFromApi, setExperimentsFromApi] = useState([]);
  const [runs, setRuns] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("fraud-pattern-analysis");
  const [selectedRun, setSelectedRun] = useState(null);
  const [historyRun, setHistoryRun] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [running, setRunning] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selected = useMemo(() => {
    const concept = researchConcepts.find(
      (item) => item.slug === selectedSlug
    );

    const apiExperiment = experimentsFromApi.find(
      (item) => item.slug === selectedSlug
    );

    return apiExperiment
      ? { ...concept, ...apiExperiment, status: apiExperiment.status || "ACTIVE" }
      : concept;
  }, [selectedSlug, experimentsFromApi]);

  const experiments = useMemo(() => {
    return researchConcepts.map((concept) => {
      const apiItem = experimentsFromApi.find(
        (item) => item.slug === concept.slug
      );

      return apiItem
        ? { ...concept, ...apiItem, status: apiItem.status || "ACTIVE" }
        : concept;
    });
  }, [experimentsFromApi]);

  const loadWorkspace = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const [experimentData, runData] = await Promise.all([
        apiRequest("/research/experiments"),
        apiRequest("/research/runs?limit=50")
      ]);

      setExperimentsFromApi(experimentData.experiments || []);
      setRuns(runData.runs || []);

      setNotice("");
    } catch (err) {
      setError(
        err.status === 401
          ? "Your login session has expired. Please sign in again."
          : err.status === 403
            ? "Research Studio requires an admin or fraud analyst account."
            : err.message || "Unable to load Research Studio."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const runExperiment = async () => {
    if (
      !selected ||
      !experimentsFromApi.some((item) => item.slug === selected.slug) ||
      running
    ) return;

    setRunning(true);
    setError("");
    setNotice("");
    setSelectedRun(null);

    try {
      const result = await apiRequest(
        `/research/experiments/${selected.slug}/run`,
        { method: "POST" }
      );

      setSelectedRun(result);
      setNotice("Research execution completed and saved to database.");

      await loadWorkspace(true);
    } catch (err) {
      setError(
        err.status === 422
          ? err.message
          : err.status === 501
            ? "This experiment has not been implemented in the backend yet."
            : err.status === 401
              ? "Your session has expired. Please sign in again."
              : err.status === 403
                ? "You do not have permission to execute research experiments."
                : err.message || "Experiment execution failed."
      );

      await loadWorkspace(true);
    } finally {
      setRunning(false);
    }
  };

  const openRun = async (run) => {
    setError("");
    setNotice("");

    try {
      const detail = await apiRequest(`/research/runs/${run.id}`);
      setHistoryRun(detail);
      setSelectedRun(detail);
      setSelectedSlug(
        detail.experiment_slug || run.experiment_slug || selectedSlug
      );
    } catch (err) {
      setError(err.message || "Unable to load run details.");
    }
  };

  const resetWorkspace = () => {
    setSelectedSlug("fraud-pattern-analysis");
    setSelectedRun(null);
    setActiveTab("Overview");
    setError("");
    setNotice("");
  };

  const metrics = selectedRun?.metrics || {};
  const results = selectedRun?.results || {};
  const outlierAnalysis = results.amount_outlier_analysis || {};
  const dataQuality = results.data_quality || {};

  return (
    <div className="research-page">
      <div className="research-header">
        <div>
          <span className="research-tag">
            UPI TWIN / RESEARCH & DEVELOPMENT
          </span>
          <h1>Research Studio</h1>
          <p>
            Execute dataset-backed research, inspect measured results
            and maintain a persistent experiment record.
          </p>
        </div>

        <div className="research-status">
          <span className="research-dot" />
          LIVE RESEARCH WORKSPACE
        </div>
      </div>

      <div className="research-notice">
        <div className="research-notice-icon">
          <Microscope size={23} />
        </div>
        <div>
          <strong>Research execution connected</strong>
          <p>
            Experiment definitions and run history are loaded from the
            backend. Fraud Pattern Analysis currently performs descriptive
            analysis on saved SQLite transactions. It does not establish
            verified fraud-detection accuracy.
          </p>
        </div>
      </div>

      {error && (
        <div className="rs-alert error">
          <AlertTriangle size={19} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rs-alert success">
          <CheckCircle2 size={19} />
          <span>{notice}</span>
        </div>
      )}

      <div className="research-stats">
        <div className="research-card">
          <div className="research-card-top">
            <span>Research Concepts</span>
            <FlaskConical className="blue" size={21} />
          </div>
          <h2>{String(experiments.length).padStart(2, "0")}</h2>
          <small>Defined research areas</small>
        </div>

        <div className="research-card">
          <div className="research-card-top">
            <span>Implemented Experiments</span>
            <ShieldCheck className="green" size={21} />
          </div>
          <h2>{experimentsFromApi.length}</h2>
          <small>Registered in backend</small>
        </div>

        <div className="research-card">
          <div className="research-card-top">
            <span>Persistent Executions</span>
            <Activity className="purple" size={21} />
          </div>
          <h2>{runs.length}</h2>
          <small>Database run records</small>
        </div>

        <div className="research-card">
          <div className="research-card-top">
            <span>Dataset Connection</span>
            <Database className="orange" size={21} />
          </div>
          <h2>{runs.length ? "Connected" : "Available"}</h2>
          <small>SQLite transaction source</small>
        </div>
      </div>

      <div className="research-tabs">
        {["Overview", "Hypothesis", "Methodology"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="research-layout">
        <section className="research-panel">
          <div className="research-panel-heading">
            <div>
              <span>EXPERIMENT CONFIGURATION</span>
              <h2>Research Workspace</h2>
            </div>
            <Beaker size={22} />
          </div>

          <label className="research-label">Select Experiment</label>

          <select
            className="research-select"
            value={selectedSlug}
            disabled={running}
            onChange={(event) => {
              setSelectedSlug(event.target.value);
              setSelectedRun(null);
              setError("");
              setNotice("");
            }}
          >
            {experiments.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>

          {selected && (
            <>
              <div className="research-selected">
                <div className="research-selected-icon">
                  <FlaskConical size={21} />
                </div>
                <div>
                  <span>SELECTED RESEARCH AREA</span>
                  <strong>{selected.category}</strong>
                  <small>
                    {selected.status === "ACTIVE" && experimentsFromApi.some(
                      (item) => item.slug === selected.slug
                    )
                      ? "Backend registered"
                      : "Research concept"}
                  </small>
                </div>
                <StatusPill
                  status={
                    experimentsFromApi.some(
                      (item) => item.slug === selected.slug
                    )
                      ? selected.status
                      : "PLANNED"
                  }
                />
              </div>

              <div className="research-description">
                {activeTab === "Overview" ? (
                  <>
                    <Target size={19} />
                    <div>
                      <strong>Research Objective</strong>
                      <p>{selected.objective}</p>
                    </div>
                  </>
                ) : activeTab === "Hypothesis" ? (
                  <>
                    <Lightbulb size={19} />
                    <div>
                      <strong>Research Hypothesis</strong>
                      <p>{selected.hypothesis}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <FileSearch size={19} />
                    <div>
                      <strong>Research Methodology</strong>
                      <p>{selected.methodology}</p>
                    </div>
                  </>
                )}
              </div>

              <div className="research-actions">
                <button
                  className="research-run"
                  onClick={runExperiment}
                  disabled={
                    running ||
                    !experimentsFromApi.some(
                      (item) => item.slug === selected.slug
                    )
                  }
                  title={
                    !experimentsFromApi.some(
                      (item) => item.slug === selected.slug
                    )
                      ? "This experiment is not registered in the backend yet."
                      : "Execute the backend research experiment"
                  }
                >
                  <Play size={16} />
                  {running ? "Executing Research..." : "Execute Experiment"}
                </button>

                <button
                  className="research-reset"
                  onClick={resetWorkspace}
                  disabled={running}
                >
                  <RotateCcw size={16} />
                  Reset View
                </button>
              </div>

              {!experimentsFromApi.some(
                (item) => item.slug === selected.slug
              ) && (
                <p className="rs-planned-note">
                  <Clock size={15} />
                  This research concept is not yet implemented in the backend.
                </p>
              )}
            </>
          )}
        </section>

        <section className="research-panel" id="research-results-panel">
          <div className="research-panel-heading">
            <div>
              <span>EXECUTION & EVALUATION</span>
              <h2>Research Results</h2>
            </div>
            <ChartNoAxesCombined size={22} />
          </div>

          {running ? (
            <div className="research-empty research-running">
              <div className="research-empty-icon">
                <Activity size={30} />
              </div>
              <h3>Executing Research Experiment</h3>
              <p>
                The backend is analysing saved transaction records.
                Please wait for the actual response.
              </p>
              <div className="research-progress"><div /></div>
            </div>
          ) : !selectedRun ? (
            <div className="research-empty">
              <div className="research-empty-icon">
                <Clock size={30} />
              </div>
              <h3>Awaiting Research Results</h3>
              <p>
                Execute the implemented experiment or select a previous
                execution from the persistent history below.
              </p>
            </div>
          ) : (
            <div className="research-result">
              <div className="research-success">
                {selectedRun.status === "COMPLETED" ? (
                  <CheckCircle2 size={25} />
                ) : (
                  <XCircle size={25} />
                )}
                <div>
                  <strong>
                    {statusLabel(selectedRun.status)}
                  </strong>
                  <span>
                    Run #{selectedRun.id} · {selectedRun.run_uuid}
                  </span>
                </div>
              </div>

              <div className="research-result-row">
                <span>Experiment</span>
                <strong>{selectedRun.experiment_name || selected.name}</strong>
              </div>
              <div className="research-result-row">
                <span>Dataset source</span>
                <strong>{selectedRun.dataset_source || "—"}</strong>
              </div>
              <div className="research-result-row">
                <span>Dataset rows</span>
                <strong>{formatNumber(selectedRun.dataset_rows, 0)}</strong>
              </div>
              <div className="research-result-row">
                <span>Execution started</span>
                <strong>{formatDate(selectedRun.started_at)}</strong>
              </div>
              <div className="research-result-row">
                <span>Execution completed</span>
                <strong>{formatDate(selectedRun.completed_at)}</strong>
              </div>

              {selectedRun.status === "COMPLETED" && (
                <>

                  {(() => {
                    const experimentSlug =
                      selectedRun.experiment_slug || selected.slug;

                    if (experimentSlug === "tal-adaptive-learning") {
                      return (
                        <>
                          <div className="rs-metrics-grid">
                            <MetricCard label="Total observations" value={formatNumber(metrics.observations, 0)} />
                            <MetricCard label="Baseline observations" value={formatNumber(metrics.baseline_observations, 0)} />
                            <MetricCard label="Evaluation observations" value={formatNumber(metrics.evaluation_observations, 0)} />
                            <MetricCard label="Adaptive threshold" value={`${formatNumber(metrics.adaptive_threshold)}%`} />
                            <MetricCard label="Baseline average risk" value={`${formatNumber(metrics.baseline_average_risk)}%`} />
                            <MetricCard label="Evaluation average risk" value={`${formatNumber(metrics.evaluation_average_risk)}%`} />
                            <MetricCard label="Threshold exceedances" value={formatNumber(metrics.evaluation_threshold_exceedances, 0)} />
                            <MetricCard label="Exceedance rate" value={`${formatNumber(metrics.evaluation_exceedance_percentage)}%`} />
                          </div>
                          <div className="rs-quality">
                            <h4>Evaluation Details</h4>
                            <p>{results.method}</p>
                            <p>Threshold basis: {results.threshold_basis}</p>
                            <p>Baseline period: {results.baseline_period?.start || "—"} to {results.baseline_period?.end || "—"}</p>
                            <p>Evaluation period: {results.evaluation_period?.start || "—"} to {results.evaluation_period?.end || "—"}</p>
                            <p>Average risk change: {formatNumber(metrics.average_risk_change)} percentage points</p>
                          </div>
                        </>
                      );
                    }

                    if (experimentSlug === "transaction-anomaly-detection") {
                      return (
                        <>
                          <div className="rs-metrics-grid">
                            <MetricCard label="Transactions analysed" value={formatNumber(metrics.transactions_analysed, 0)} />
                            <MetricCard label="Detected anomalies" value={formatNumber(metrics.anomaly_count, 0)} />
                            <MetricCard label="Anomaly rate" value={`${formatNumber(metrics.anomaly_percentage)}%`} />
                            <MetricCard label="Normal records" value={formatNumber(metrics.normal_count, 0)} />
                            <MetricCard label="Features used" value={formatNumber(metrics.feature_count, 0)} />
                          </div>
                          <div className="rs-quality">
                            <h4>Algorithm Configuration</h4>
                            <p>Algorithm: {results.algorithm || "—"}</p>
                            <p>Estimators: {formatNumber(results.parameters?.n_estimators, 0)}</p>
                            <p>Contamination: {String(results.parameters?.contamination ?? "—")}</p>
                            <p>Random state: {formatNumber(results.parameters?.random_state, 0)}</p>
                            <p>Features: {(results.parameters?.features || []).join(", ") || "—"}</p>
                          </div>
                          <div className="rs-quality">
                            <h4>Highest-ranked anomaly samples</h4>
                            {(results.top_anomalies || []).slice(0, 10).map((item, index) => (
                              <p key={item.transaction_id || index}>
                                {item.transaction_id || `Sample ${index + 1}`} · {item.transaction_type} · Amount ₹{formatNumber(item.amount)} · Risk {formatNumber(item.risk_percentage)}% · Score {formatNumber(item.anomaly_score)}
                              </p>
                            ))}
                            {!(results.top_anomalies || []).length && <p>No anomaly samples returned.</p>}
                          </div>
                        </>
                      );
                    }

                    if (experimentSlug === "concept-drift-evaluation") {
                      const features = results.features || {};
                      return (
                        <>
                          <div className="rs-metrics-grid">
                            <MetricCard label="Valid observations" value={formatNumber(metrics.valid_observations, 0)} />
                            <MetricCard label="Reference window" value={formatNumber(metrics.reference_window_rows, 0)} />
                            <MetricCard label="Comparison window" value={formatNumber(metrics.comparison_window_rows, 0)} />
                            <MetricCard label="Amount PSI" value={formatNumber(metrics.amount_psi, 6)} />
                            <MetricCard label="Risk PSI" value={formatNumber(metrics.risk_psi, 6)} />
                            <MetricCard label="Amount KS p-value" value={formatNumber(metrics.amount_ks_p_value, 8)} />
                            <MetricCard label="Risk KS p-value" value={formatNumber(metrics.risk_ks_p_value, 8)} />
                          </div>
                          <div className="rs-quality">
                            <h4>Feature Distribution Comparison</h4>
                            {Object.entries(features).map(([name, item]) => (
                              <div key={name}>
                                <strong>{name.replaceAll("_", " ")}</strong>
                                <p>PSI: {formatNumber(item.psi, 6)} · KS statistic: {formatNumber(item.ks_statistic, 6)} · KS p-value: {formatNumber(item.ks_p_value, 8)}</p>
                                <p>Reference mean: {formatNumber(item.reference_mean)} · Comparison mean: {formatNumber(item.comparison_mean)}</p>
                              </div>
                            ))}
                            <p>Method: {results.method || "—"}</p>
                            <p>Reference period: {results.reference_window?.start || "—"} to {results.reference_window?.end || "—"}</p>
                            <p>Comparison period: {results.comparison_window?.start || "—"} to {results.comparison_window?.end || "—"}</p>
                          </div>
                        </>
                      );
                    }

                    if (experimentSlug === "adversarial-model-testing") {
                      return (
                        <>
                          <div className="rs-metrics-grid">
                            <MetricCard label="Scenarios tested" value={formatNumber(metrics.scenario_count, 0)} />
                            <MetricCard label="Baseline probability" value={`${formatNumber((metrics.baseline_probability ?? 0) * 100)}%`} />
                            <MetricCard label="Baseline decision" value={metrics.baseline_decision || "—"} />
                            <MetricCard label="Probability changes" value={formatNumber(metrics.scenarios_with_probability_change, 0)} />
                            <MetricCard label="Decision changes" value={formatNumber(metrics.scenarios_with_decision_change, 0)} />
                            <MetricCard label="Maximum probability change" value={`${formatNumber((metrics.maximum_absolute_probability_change ?? 0) * 100)} percentage points`} />
                          </div>
                          <div className="rs-quality">
                            <h4>Controlled Synthetic Scenarios</h4>
                            {(results.scenarios || []).map((item, index) => (
                              <div key={item.scenario || index}>
                                <strong>{(item.scenario || "Scenario").replaceAll("_", " ")}</strong>
                                <p>Probability: {formatNumber((item.fraud_probability ?? 0) * 100)}% · Risk: {formatNumber(item.risk_percentage)}% · Decision: {item.decision || "—"}</p>
                                <p>Probability delta: {formatNumber((item.probability_delta ?? 0) * 100)} percentage points · Decision changed: {item.decision_changed ? "Yes" : "No"}</p>
                              </div>
                            ))}
                          </div>
                        </>
                      );
                    }

                    return (
                      <>
                  <div className="rs-metrics-grid">
                    <MetricCard
                      label="Transactions analysed"
                      value={formatNumber(metrics.transaction_count, 0)}
                    />
                    <MetricCard
                      label="Average amount"
                      value={formatNumber(metrics.average_amount)}
                    />
                    <MetricCard
                      label="Average risk score"
                      value={
                        metrics.average_risk_percentage === null ||
                        metrics.average_risk_percentage === undefined
                          ? "—"
                          : `${formatNumber(metrics.average_risk_percentage)}%`
                      }
                    />
                    <MetricCard
                      label="Amount outliers"
                      value={formatNumber(metrics.amount_outlier_count, 0)}
                      note={`${formatNumber(metrics.amount_outlier_percentage)}% of valid amounts`}
                    />
                  </div>

                  <div className="rs-detail-grid">
                    <MetricCard
                      label="Median amount"
                      value={formatNumber(metrics.median_amount)}
                    />
                    <MetricCard
                      label="Maximum amount"
                      value={formatNumber(metrics.maximum_amount)}
                    />
                    <MetricCard
                      label="Valid amount records"
                      value={formatNumber(metrics.valid_amount_count, 0)}
                    />
                    <MetricCard
                      label="Valid risk records"
                      value={formatNumber(metrics.valid_risk_score_count, 0)}
                    />
                  </div>

                  <Distribution
                    title="Transaction Type Distribution"
                    data={results.transaction_type_distribution}
                  />
                  <Distribution
                    title="Model Decision Distribution"
                    data={results.decision_distribution}
                  />

                  <div className="rs-outlier-box">
                    <h4>Amount Outlier Analysis · IQR</h4>
                    <div>
                      <span>Lower bound</span>
                      <strong>{formatNumber(outlierAnalysis.lower_bound)}</strong>
                    </div>
                    <div>
                      <span>Upper bound</span>
                      <strong>{formatNumber(outlierAnalysis.upper_bound)}</strong>
                    </div>
                    <div>
                      <span>Outlier count</span>
                      <strong>{formatNumber(outlierAnalysis.outlier_count, 0)}</strong>
                    </div>
                  </div>

                  <div className="rs-quality">
                    <h4>Dataset Quality & Limitations</h4>
                    <div>
                      <span>Total rows</span>
                      <strong>{formatNumber(dataQuality.total_rows, 0)}</strong>
                    </div>
                    <div>
                      <span>Valid amount rows</span>
                      <strong>{formatNumber(dataQuality.valid_amount_rows, 0)}</strong>
                    </div>
                    <div>
                      <span>Ground-truth fraud labels</span>
                      <strong>Unavailable</strong>
                    </div>
                    <p>
                      Model decisions are not independently verified fraud labels.
                      IQR outliers indicate unusual amounts, not confirmed fraud.
                      These statistics do not measure model accuracy.
                    </p>
                  </div>


                      </>
                    );
                  })()}

                  {Array.isArray(results.interpretation) &&
                    results.interpretation.length > 0 && (
                      <div className="rs-interpretation">
                        <h4>Research Interpretation</h4>
                        {results.interpretation.map((item, index) => (
                          <p key={index}>• {item}</p>
                        ))}
                      </div>
                    )}
                </>
              )}

              {selectedRun.status === "FAILED" && (
                <div className="rs-alert error">
                  <AlertTriangle size={18} />
                  <span>{selectedRun.error_message || "This execution failed."}</span>
                </div>
              )}

              <div className="rs-fingerprint">
                <span>Dataset fingerprint (SHA-256)</span>
                <code>{selectedRun.dataset_fingerprint || "—"}</code>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="research-panel research-experiment-list">
        <div className="research-panel-heading">
          <div>
            <span>RESEARCH PORTFOLIO</span>
            <h2>Experiment Catalogue</h2>
          </div>
          <Layers3 size={22} />
        </div>

        <div className="research-catalogue">
          {experiments.map((item, index) => {
            const implemented = experimentsFromApi.some(
              (apiItem) => apiItem.slug === item.slug
            );

            return (
              <button
                className={`research-catalogue-item ${
                  selectedSlug === item.slug ? "selected" : ""
                }`}
                key={item.slug}
                onClick={() => {
                  setSelectedSlug(item.slug);
                  setSelectedRun(null);
                  setError("");
                  setNotice("");
                }}
              >
                <span className="research-catalogue-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="research-catalogue-info">
                  <strong>{item.name}</strong>
                  <small>{item.category}</small>
                </span>
                <StatusPill
                  status={implemented ? item.status : "PLANNED"}
                />
                <ArrowRight size={16} />
              </button>
            );
          })}
        </div>
      </section>

      <section className="research-panel research-history">
        <div className="research-panel-heading">
          <div>
            <span>PERSISTENT DATABASE ACTIVITY</span>
            <h2>Experiment Execution History</h2>
          </div>
          <History size={22} />
        </div>

        <div className="rs-history-toolbar">
          <p>
            {runs.length} stored execution{runs.length === 1 ? "" : "s"}
          </p>
          <button
            className="rs-refresh"
            onClick={() => loadWorkspace(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw size={15} />
            {refreshing ? "Refreshing..." : "Refresh History"}
          </button>
        </div>

        {loading ? (
          <div className="research-history-empty">
            <Activity size={23} />
            <strong>Loading research history...</strong>
          </div>
        ) : runs.length === 0 ? (
          <div className="research-history-empty">
            <Clock size={23} />
            <strong>No persistent executions found</strong>
            <p>Execute an implemented experiment to create a database record.</p>
          </div>
        ) : (
          runs.map((run) => (
            <button
              className={`rs-history-button ${
              historyRun?.id === run.id ? "active" : ""
            }`}
              key={run.id}
              onClick={() => openRun(run)}
            >
              <div className="research-history-icon">
                {run.status === "COMPLETED" ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <AlertTriangle size={18} />
                )}
              </div>
              <div className="research-history-info">
                <strong>{run.experiment_name || "Research Experiment"}</strong>
                <span>
                  Run #{run.id} · {formatDate(run.started_at)}
                  {" · "}
                  {formatNumber(run.dataset_rows, 0)} rows
                </span>
              </div>
              <StatusPill status={run.status} />
              <Eye size={17} />
            </button>
          ))
        )}
      </section>

      {historyRun && (
        <div
          className="rs-history-modal-backdrop"
          onClick={() => setHistoryRun(null)}
          role="presentation"
        >
          <section
            className="rs-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rs-history-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="rs-history-modal-header">
              <div>
                <span>RESEARCH EXECUTION HISTORY</span>
                <h2 id="rs-history-modal-title">
                  {historyRun.experiment_name || "Research Experiment"}
                </h2>
                <p>Run #{historyRun.id} · {historyRun.run_uuid}</p>
              </div>
              <button
                type="button"
                className="rs-history-modal-close"
                onClick={() => setHistoryRun(null)}
                aria-label="Close run details"
              >
                ×
              </button>
            </header>

            <div className="rs-history-modal-body">
              <div className="rs-history-modal-status">
                <strong>{statusLabel(historyRun.status)}</strong>
                <span>{historyRun.model_name || "Model information unavailable"}</span>
              </div>

              <h3>Execution information</h3>
              <div className="rs-history-modal-info">
                <div><span>Dataset source</span><strong>{historyRun.dataset_source || "—"}</strong></div>
                <div><span>Dataset rows</span><strong>{formatNumber(historyRun.dataset_rows, 0)}</strong></div>
                <div><span>Started</span><strong>{formatDate(historyRun.started_at)}</strong></div>
                <div><span>Completed</span><strong>{formatDate(historyRun.completed_at)}</strong></div>
              </div>

              {historyRun.status === "FAILED" && (
                <div className="rs-history-modal-error">
                  {historyRun.error_message || "This execution failed."}
                </div>
              )}

              <h3>Saved metrics</h3>
              {Object.keys(historyRun.metrics || {}).length ? (
                <div className="rs-history-modal-metrics">
                  {Object.entries(historyRun.metrics).map(([key, value]) => (
                    <div key={key}>
                      <span>{key.replaceAll("_", " ")}</span>
                      <strong>
                        {typeof value === "number"
                          ? formatNumber(value, 6)
                          : String(value ?? "—")}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rs-history-modal-empty">No metrics were saved for this run.</p>
              )}

              <h3>Complete saved results</h3>
              <div className="rs-readable-report">
                <ReadableResultValue value={historyRun.results || {}} />
              </div>

              <h3>Dataset fingerprint · SHA-256</h3>
              <code className="rs-history-modal-fingerprint">
                {historyRun.dataset_fingerprint || "Unavailable"}
              </code>
            </div>

            <footer className="rs-history-modal-footer">
              <button type="button" onClick={() => setHistoryRun(null)}>
                Close details
              </button>
            </footer>
          </section>
        </div>
      )}

      <div className="research-disclaimer">
        <Lightbulb size={17} />
        Research objectives and hypotheses are proposed concepts.
        Scientific effectiveness and novelty require independent,
        dataset-backed validation.
      </div>
    </div>
  );
}
