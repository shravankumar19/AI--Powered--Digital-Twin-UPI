import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowRight, BrainCircuit,
  CheckCircle2, Clock, Database, Gauge, History,
  RefreshCw, ShieldCheck, TrendingUp, BarChart3
} from "lucide-react";
import "./DriftMonitor.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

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
    const error = new Error(
      data?.detail || `Request failed (${response.status})`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

const formatDate = (value) => {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
};

const formatNumber = (value, digits = 4) =>
  Number.isFinite(Number(value))
    ? Number(value).toFixed(digits)
    : "—";

const getSeverity = (psi) => {
  if (psi < 0.10) return "Low";
  if (psi < 0.25) return "Moderate";
  return "High";
};

const features = [
  { key: "amount", name: "Transaction Amount", description: "Monitors changes in transaction value." },
  { key: "risk_percentage", name: "Risk Percentage", description: "Monitors changes in predicted transaction risk." }
];

function MetricCard({ icon: Icon, label, value, detail, tone = "blue" }) {
  return (
    <article className="drift-card">
      <div className="drift-card-top">
        <span>{label}</span>
        <div className={`drift-icon ${tone}`}><Icon size={19} /></div>
      </div>
      <h2>{value}</h2>
      <small>{detail}</small>
    </article>
  );
}

function FeatureCard({ feature, result }) {
  if (!result) return null;

  const psi = Number(result.psi);
  const severity = getSeverity(psi);
  const width = Math.min(100, Math.max(0, (psi / 0.5) * 100));

  return (
    <article className="drift-feature-card">
      <div className="drift-feature-title">
        <div>
          <h3>{feature.name}</h3>
          <p>{feature.description}</p>
        </div>
        <span className={`drift-severity ${severity.toLowerCase()}`}>
          {severity} drift
        </span>
      </div>

      <div className="drift-psi-heading">
        <span>Population Stability Index (PSI)</span>
        <strong>{formatNumber(psi, 6)}</strong>
      </div>

      <div className="drift-psi-track">
        <div
          className={`drift-psi-fill ${severity.toLowerCase()}`}
          style={{ width: `${width}%` }}
        />
      </div>

      <div className="drift-stat-grid">
        <div>
          <span>KS statistic</span>
          <strong>{formatNumber(result.ks_statistic, 6)}</strong>
        </div>
        <div>
          <span>KS p-value</span>
          <strong>{formatNumber(result.ks_p_value, 8)}</strong>
        </div>
        <div>
          <span>Reference mean</span>
          <strong>{formatNumber(result.reference_mean, 2)}</strong>
        </div>
        <div>
          <span>Comparison mean</span>
          <strong>{formatNumber(result.comparison_mean, 2)}</strong>
        </div>
      </div>
    </article>
  );
}

export default function DriftMonitor() {
  const [analysis, setAnalysis] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [selectedRun, setSelectedRun] = useState(null);

  const [scenarioAnalysis, setScenarioAnalysis] = useState(null);
  const [scenarioHistory, setScenarioHistory] = useState([]);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioHistoryLoading, setScenarioHistoryLoading] = useState(true);
  const [scenarioError, setScenarioError] = useState("");
  const [scenarioHistoryError, setScenarioHistoryError] = useState("");

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const data = await apiRequest("/drift-monitor/history?limit=20");
      setHistory(data.runs || []);
    } catch (err) {
      setHistoryError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadScenarioHistory = useCallback(async () => {
    setScenarioHistoryLoading(true);
    setScenarioHistoryError("");

    try {
      const data = await apiRequest(
        "/drift-monitor/scenario-history?limit=20"
      );
      setScenarioHistory(data.runs || []);
    } catch (err) {
      setScenarioHistoryError(err.message);
    } finally {
      setScenarioHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    loadScenarioHistory();
  }, [loadHistory, loadScenarioHistory]);

  const runAnalysis = async () => {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/drift-monitor/analyze", {
        method: "POST"
      });

      setAnalysis(data.analysis);
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runScenarioAnalysis = async () => {
    if (scenarioLoading) return;

    setScenarioLoading(true);
    setScenarioError("");

    try {
      const data = await apiRequest(
        "/drift-monitor/scenario-analysis",
        { method: "POST" }
      );

      setScenarioAnalysis(data.analysis);
      await loadScenarioHistory();
    } catch (err) {
      setScenarioError(err.message);
    } finally {
      setScenarioLoading(false);
    }
  };

  const metrics = analysis?.metrics;
  const results = analysis?.results;
  const assessment = metrics?.overall_assessment;

  const driftCount = useMemo(() => {
    if (!results?.features) return 0;
    return Object.values(results.features).filter(
      (item) => getSeverity(Number(item.psi)) !== "Low"
    ).length;
  }, [results]);

  const featureResults = results?.features || {};

  return (
    <main className="drift-page">
      <header className="drift-header">
        <div>
          <div className="drift-eyebrow">
            <Activity size={14} /> MODEL OBSERVABILITY
          </div>
          <h1>Drift Monitor</h1>
          <p>
            Monitor changes in transaction data distributions using
            statistical drift analysis.
          </p>
        </div>

        <div className="drift-live-status">
          <span className="drift-live-dot" />
          Backend connected through authenticated API
        </div>
      </header>

      <section className="drift-notice">
        <div className="drift-notice-icon"><BrainCircuit size={21} /></div>
        <div>
          <strong>Statistical distribution monitoring</strong>
          <p>
            Compare chronological transaction windows to identify changes
            in transaction amount and predicted risk distributions.
            This analysis does not automatically retrain or modify your model.
          </p>
        </div>
      </section>

      <section className="drift-metrics">
        <MetricCard
          icon={Database}
          label="VALID OBSERVATIONS"
          value={metrics?.valid_observations ?? "—"}
          detail="Valid chronological transactions"
          tone="blue"
        />
        <MetricCard
          icon={Gauge}
          label="DRIFT ASSESSMENT"
          value={assessment || "Awaiting analysis"}
          detail="Based on the highest feature PSI"
          tone="purple"
        />
        <MetricCard
          icon={AlertTriangle}
          label="FEATURE ALERTS"
          value={metrics ? driftCount : "—"}
          detail="Features with moderate or high PSI"
          tone="orange"
        />
        <MetricCard
          icon={History}
          label="SAVED ANALYSES"
          value={history.length}
          detail="Latest saved runs available"
          tone="green"
        />
      </section>

      <section className="drift-main-grid">
        <article className="drift-panel drift-analysis-panel">
          <div className="drift-panel-heading">
            <div>
              <span>ANALYSIS CONTROL</span>
              <h2>Run drift evaluation</h2>
              <p>Execute the existing PSI and KS evaluation engine.</p>
            </div>
            <div className="drift-heading-icon"><BarChart3 size={21} /></div>
          </div>

          <div className="drift-engine-info">
            <div><CheckCircle2 size={16} /> Chronological window comparison</div>
            <div><CheckCircle2 size={16} /> PSI and Kolmogorov–Smirnov tests</div>
            <div><CheckCircle2 size={16} /> Results saved to SQLite history</div>
          </div>

          <button
            className="drift-run-btn"
            onClick={runAnalysis}
            disabled={loading}
          >
            {loading
              ? <><RefreshCw size={17} className="drift-spin" /> Analyzing transactions...</>
              : <><Activity size={17} /> Run drift analysis <ArrowRight size={16} /></>}
          </button>

          {error && (
            <div className="drift-error">
              <AlertTriangle size={17} />
              <span>{error}</span>
            </div>
          )}

          {analysis && (
            <div className="drift-success">
              <CheckCircle2 size={17} />
              Analysis completed and saved successfully.
            </div>
          )}
        </article>

        <article className="drift-panel">
          <div className="drift-panel-heading">
            <div>
              <span>DATASET OVERVIEW</span>
              <h2>Comparison windows</h2>
              <p>Chronological split used by the research engine.</p>
            </div>
            <Clock size={21} className="drift-muted-icon" />
          </div>

          {results ? (
            <div className="drift-window-list">
              <div className="drift-window">
                <span className="drift-window-tag reference">REFERENCE</span>
                <strong>{metrics.reference_window_rows} observations</strong>
                <small>{formatDate(results.reference_window?.start)}</small>
                <small>to {formatDate(results.reference_window?.end)}</small>
              </div>
              <div className="drift-window-arrow"><ArrowRight size={18} /></div>
              <div className="drift-window">
                <span className="drift-window-tag comparison">COMPARISON</span>
                <strong>{metrics.comparison_window_rows} observations</strong>
                <small>{formatDate(results.comparison_window?.start)}</small>
                <small>to {formatDate(results.comparison_window?.end)}</small>
              </div>
            </div>
          ) : (
            <div className="drift-empty-inline">
              <Database size={25} />
              <strong>No evaluation loaded</strong>
              <span>Run an analysis to view the actual data windows.</span>
            </div>
          )}
        </article>
      </section>

      <section
        id="drift-results"
        className="drift-panel drift-results-panel"
      >
        <div className="drift-panel-heading">
          <div>
            <span>FEATURE INTELLIGENCE</span>
            <h2>Distribution analysis</h2>
            <p>Actual statistical results returned by the backend.</p>
          </div>
          <TrendingUp size={22} className="drift-muted-icon" />
        </div>

        {results ? (
          <div className="drift-feature-grid">
            {features.map((feature) => (
              <FeatureCard
                key={feature.key}
                feature={feature}
                result={featureResults[feature.key]}
              />
            ))}
          </div>
        ) : (
          <div className="drift-empty-inline">
            <BarChart3 size={27} />
            <strong>Waiting for real analysis results</strong>
            <span>No illustrative or fabricated feature values are displayed.</span>
          </div>
        )}
      </section>

      {results && (
        <section className="drift-panel">
          <div className="drift-panel-heading">
            <div>
              <span>RESEARCH INTERPRETATION</span>
              <h2>What these results mean</h2>
            </div>
            <ShieldCheck size={22} className="drift-muted-icon" />
          </div>

          <div className="drift-interpretation">
            {(results.interpretation || []).map((item, index) => (
              <div key={index}>
                <CheckCircle2 size={16} />
                <p>{item}</p>
              </div>
            ))}
          </div>
        </section>
      )}


      <section className="drift-panel scenario-drift-panel">
        <div className="drift-panel-heading">
          <div>
            <span>SIMULATION SCENARIO INTELLIGENCE</span>
            <h2>Scenario-wise distribution comparison</h2>
            <p>
              Compare NORMAL, FRAUD and MIXED simulation categories using
              pairwise PSI and two-sample KS tests.
            </p>
          </div>
          <div className="drift-heading-icon">
            <Activity size={21} />
          </div>
        </div>

        <div className="scenario-drift-intro">
          <div>
            <strong>Separate from chronological drift</strong>
            <span>
              This analysis compares labelled simulation categories.
              Historical UNSPECIFIED transactions are excluded.
            </span>
          </div>
          <button
            className="drift-run-btn scenario-drift-run-btn"
            onClick={runScenarioAnalysis}
            disabled={scenarioLoading}
          >
            {scenarioLoading
              ? <><RefreshCw size={17} className="drift-spin" /> Comparing scenarios...</>
              : <><BarChart3 size={17} /> Run scenario comparison <ArrowRight size={16} /></>}
          </button>
        </div>

        {scenarioError && (
          <div className="drift-error">
            <AlertTriangle size={17} />
            <span>{scenarioError}</span>
          </div>
        )}

        {scenarioAnalysis && (
          <div className="drift-success">
            <CheckCircle2 size={17} />
            Scenario comparison completed and saved.
            Run #{scenarioAnalysis.id}
          </div>
        )}

        {scenarioAnalysis?.metrics && (
          <>
            <div className="scenario-drift-count-grid">
              {["NORMAL", "FRAUD", "MIXED"].map((name) => (
                <div className="scenario-drift-count" key={name}>
                  <span>{name} SCENARIO</span>
                  <strong>
                    {scenarioAnalysis.metrics.scenario_counts?.[name] ?? 0}
                  </strong>
                  <small>transactions</small>
                </div>
              ))}
              <div className="scenario-drift-count excluded">
                <span>COMPARISONS</span>
                <strong>
                  {scenarioAnalysis.metrics.completed_comparisons ?? 0}/
                  {scenarioAnalysis.metrics.total_comparisons ?? 3}
                </strong>
                <small>completed pairs</small>
              </div>
            </div>

            <div className="scenario-drift-pair-grid">
              {(scenarioAnalysis.results?.comparisons || []).map((pair) => (
                <article
                  className="scenario-drift-pair"
                  key={`${pair.reference_scenario}-${pair.comparison_scenario}`}
                >
                  <div className="scenario-drift-pair-heading">
                    <div>
                      <span>REFERENCE → COMPARISON</span>
                      <h3>
                        {pair.reference_scenario} <ArrowRight size={14} />{" "}
                        {pair.comparison_scenario}
                      </h3>
                    </div>
                    <span className={`scenario-drift-status ${
                      pair.status === "COMPLETED" ? "completed" : "insufficient"
                    }`}>
                      {pair.status === "COMPLETED" ? "Completed" : "Insufficient data"}
                    </span>
                  </div>

                  <div className="scenario-drift-sample-line">
                    <span>
                      Reference: <strong>{pair.reference_count}</strong>
                    </span>
                    <span>
                      Comparison: <strong>{pair.comparison_count}</strong>
                    </span>
                  </div>

                  {pair.status === "COMPLETED" ? (
                    <div className="scenario-drift-feature-list">
                      {features.map((feature) => {
                        const result = pair.features?.[feature.key];
                        if (!result) return null;

                        return (
                          <div className="scenario-drift-feature" key={feature.key}>
                            <h4>{feature.name}</h4>
                            <div className="scenario-drift-stat-grid">
                              <div>
                                <span>PSI</span>
                                <strong>{formatNumber(result.psi, 6)}</strong>
                              </div>
                              <div>
                                <span>KS statistic</span>
                                <strong>{formatNumber(result.ks_statistic, 6)}</strong>
                              </div>
                              <div>
                                <span>KS p-value</span>
                                <strong>{formatNumber(result.ks_p_value, 8)}</strong>
                              </div>
                              <div>
                                <span>Reference mean</span>
                                <strong>{formatNumber(result.reference_mean, 2)}</strong>
                              </div>
                              <div>
                                <span>Comparison mean</span>
                                <strong>{formatNumber(result.comparison_mean, 2)}</strong>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="scenario-drift-insufficient">
                      {pair.message || "Not enough valid observations for this comparison."}
                    </p>
                  )}
                </article>
              ))}
            </div>

            <div className="scenario-drift-decision-section">
              <h3>Model decision distribution by scenario</h3>
              <p>
                These are model decisions, not confirmed fraud outcomes.
              </p>
              <div className="scenario-drift-decision-grid">
                {["NORMAL", "FRAUD", "MIXED"].map((name) => {
                  const detail = scenarioAnalysis.results?.scenarios?.[name];
                  const decisions = detail?.decision_distribution || {};
                  return (
                    <div className="scenario-drift-decision-card" key={name}>
                      <strong>{name}</strong>
                      <span>{detail?.total_transactions ?? 0} transactions</span>
                      <div>
                        <span>APPROVE</span>
                        <b>{decisions.APPROVE ?? 0}</b>
                      </div>
                      <div>
                        <span>REVIEW</span>
                        <b>{decisions.REVIEW ?? 0}</b>
                      </div>
                      <div>
                        <span>BLOCK</span>
                        <b>{decisions.BLOCK ?? 0}</b>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="scenario-drift-limitations">
              <ShieldCheck size={18} />
              <div>
                <strong>Research interpretation and limitations</strong>
                {(scenarioAnalysis.results?.interpretation || []).map((item, index) => (
                  <p key={index}>{item}</p>
                ))}
              </div>
            </div>
          </>
        )}

        {!scenarioAnalysis && !scenarioLoading && (
          <div className="drift-empty-inline">
            <BarChart3 size={27} />
            <strong>No scenario comparison loaded</strong>
            <span>Run the scenario analysis to view measured pairwise results.</span>
          </div>
        )}

        <div className="scenario-drift-history">
          <div className="drift-panel-heading">
            <div>
              <span>PERSISTED SCENARIO RECORDS</span>
              <h2>Scenario analysis history</h2>
              <p>Saved independently from chronological drift history.</p>
            </div>
            <button
              className="drift-refresh-btn"
              onClick={loadScenarioHistory}
              disabled={scenarioHistoryLoading}
              title="Refresh scenario history"
            >
              <RefreshCw
                size={16}
                className={scenarioHistoryLoading ? "drift-spin" : ""}
              />
            </button>
          </div>

          {scenarioHistoryLoading ? (
            <div className="drift-history-empty">
              <RefreshCw size={21} className="drift-spin" />
              Loading scenario history...
            </div>
          ) : scenarioHistoryError ? (
            <div className="drift-error">
              <AlertTriangle size={17} />
              <span>{scenarioHistoryError}</span>
            </div>
          ) : scenarioHistory.length === 0 ? (
            <div className="drift-history-empty">
              <History size={25} />
              <strong>No scenario analyses saved yet</strong>
              <p>Completed scenario comparisons will appear here.</p>
            </div>
          ) : (
            <div className="scenario-drift-history-list">
              {scenarioHistory.map((run) => (
                <div className="scenario-drift-history-row" key={run.id}>
                  <div>
                    <strong>Scenario analysis #{run.id}</strong>
                    <span>{formatDate(run.created_at)}</span>
                    <small>
                      {run.metrics?.total_labeled_scenario_transactions ?? 0} labelled transactions ·{" "}
                      {run.metrics?.completed_comparisons ?? 0}/
                      {run.metrics?.total_comparisons ?? 3} comparisons
                    </small>
                  </div>
                  <span className="scenario-drift-status completed">
                    {run.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="drift-panel drift-method-panel">
        <div className="drift-panel-heading">
          <div>
            <span>METHOD DOCUMENTATION</span>
            <h2>Understanding drift metrics</h2>
            <p>How the current evaluation measures distribution change.</p>
          </div>
        </div>

        <div className="drift-methodology">
          <div>
            <strong>Population Stability Index (PSI)</strong>
            <p>
              Measures the difference between reference and comparison
              distributions. Current assessment bands are heuristic:
              below 0.10 low, 0.10–0.25 moderate, and 0.25 or above high.
            </p>
          </div>
          <div>
            <strong>Kolmogorov–Smirnov test</strong>
            <p>
              Compares two empirical distributions. The KS statistic
              measures their maximum separation; the p-value provides
              evidence against equal distributions under test assumptions.
            </p>
          </div>
          <div>
            <strong>Important limitation</strong>
            <p>
              Distribution drift alone does not prove concept drift or
              model degradation. Verified fraud labels and performance
              evaluation are required to assess predictive quality.
            </p>
          </div>
        </div>
      </section>

      <section className="drift-panel drift-history-panel">
        <div className="drift-panel-heading">
          <div>
            <span>ANALYSIS RECORDS</span>
            <h2>Saved analysis history</h2>
            <p>Persisted backend records, not temporary browser state.</p>
          </div>
          <button
            className="drift-refresh-btn"
            onClick={loadHistory}
            disabled={historyLoading}
            title="Refresh history"
          >
            <RefreshCw size={16} className={historyLoading ? "drift-spin" : ""} />
          </button>
        </div>

        {historyLoading ? (
          <div className="drift-history-empty">
            <RefreshCw size={22} className="drift-spin" />
            Loading saved analyses...
          </div>
        ) : historyError ? (
          <div className="drift-error">
            <AlertTriangle size={17} /> {historyError}
          </div>
        ) : history.length === 0 ? (
          <div className="drift-history-empty">
            <History size={27} />
            <strong>No saved analyses yet</strong>
            <p>Your completed evaluations will appear here.</p>
          </div>
        ) : (
          <div className="drift-history-list">
            {history.map((item) => (
              <div className={`drift-history-row ${selectedRun?.id === item.id ? "selected" : ""}`} key={item.id}>
                <div className="drift-history-icon">
                  <CheckCircle2 size={18} />
                </div>
                <div className="drift-history-info">
                  <strong>Distribution analysis #{item.id}</strong>
                  <span>{formatDate(item.created_at)}</span>
                  <small>
                    {item.metrics?.valid_observations ?? "—"} valid observations
                  </small>
                </div>
                <strong className="drift-history-score">
                  {item.metrics?.overall_assessment || item.status}
                </strong>
                <button
                  className="drift-history-view"
                  onClick={() => setSelectedRun(item)}
                >
                  View results
                </button>
              </div>
            ))}
          </div>
        )}
      </section>


      {selectedRun && (
        <div className="drift-modal-backdrop" onClick={() => setSelectedRun(null)}>
          <section
            className="drift-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drift-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="drift-modal-header">
              <div>
                <span>HISTORICAL ANALYSIS</span>
                <h2 id="drift-modal-title">Analysis #{selectedRun.id} results</h2>
                <p>{formatDate(selectedRun.created_at)}</p>
              </div>
              <button
                className="drift-modal-close"
                onClick={() => setSelectedRun(null)}
                aria-label="Close results"
              >×</button>
            </div>

            <div className="drift-modal-summary">
              <div>
                <span>Assessment</span>
                <strong>{selectedRun.metrics?.overall_assessment || selectedRun.status}</strong>
              </div>
              <div>
                <span>Valid observations</span>
                <strong>{selectedRun.metrics?.valid_observations ?? "—"}</strong>
              </div>
            </div>

            <h3 className="drift-modal-section-title">Feature results</h3>

            <div className="drift-modal-feature-list">
              {features.map((feature) => {
                const result = selectedRun.results?.features?.[feature.key];
                if (!result) return null;

                return (
                  <div className="drift-modal-feature" key={feature.key}>
                    <h4>{feature.name}</h4>
                    <div className="drift-modal-values">
                      <div><span>PSI</span><strong>{formatNumber(result.psi, 6)}</strong></div>
                      <div><span>KS statistic</span><strong>{formatNumber(result.ks_statistic, 6)}</strong></div>
                      <div><span>KS p-value</span><strong>{formatNumber(result.ks_p_value, 8)}</strong></div>
                      <div><span>Reference mean</span><strong>{formatNumber(result.reference_mean, 2)}</strong></div>
                      <div><span>Comparison mean</span><strong>{formatNumber(result.comparison_mean, 2)}</strong></div>
                    </div>
                  </div>
                );
              })}
            </div>

            <h3 className="drift-modal-section-title">Comparison windows</h3>
            <div className="drift-modal-windows">
              <div>
                <strong>Reference window</strong>
                <span>{formatDate(selectedRun.results?.reference_window?.start)}</span>
                <span>to {formatDate(selectedRun.results?.reference_window?.end)}</span>
              </div>
              <div>
                <strong>Comparison window</strong>
                <span>{formatDate(selectedRun.results?.comparison_window?.start)}</span>
                <span>to {formatDate(selectedRun.results?.comparison_window?.end)}</span>
              </div>
            </div>

            <button
              className="drift-modal-done"
              onClick={() => setSelectedRun(null)}
            >Close results</button>
          </section>
        </div>
      )}

      <div className="drift-disclaimer">
        <AlertTriangle size={17} />
        <span>
          This module evaluates transaction amount and predicted risk
          distributions using the existing research engine. It does not
          establish fraud-label concept drift or verify model accuracy.
          Analysis is read-only and does not retrain or modify the production model.
        </span>
      </div>
    </main>
  );
}
