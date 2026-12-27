import { useCallback, useEffect, useState } from "react";
import {
  Activity, Server, Wifi, ShieldCheck, Play, RotateCcw,
  AlertTriangle, CheckCircle2, Database, Network, Clock,
  History, Zap, Gauge, RefreshCw, Cloud, ArrowRight,
  XCircle, LoaderCircle
} from "lucide-react";
import "./ResilienceLab.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

const scenarios = [
  {
    name: "Bank Server Failure",
    description: "Tests isolated bank-adapter failure handling.",
    icon: Server
  },
  {
    name: "Network Latency Spike",
    description: "Measures the real browser-to-backend request time.",
    icon: Wifi
  },
  {
    name: "Database Connection Failure",
    description: "Tests isolated database failure and recovery.",
    icon: Database
  },
  {
    name: "Payment Gateway Outage",
    description: "Tests isolated gateway fallback and retry handling.",
    icon: Cloud
  },
  {
    name: "Multiple Node Failure",
    description: "Tests multiple isolated adapter failures.",
    icon: Network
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
    const error = new Error(
      data?.detail || `Request failed (${response.status})`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

function formatDate(value) {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
}

function formatMs(value) {
  return Number.isFinite(Number(value))
    ? `${Number(value).toFixed(2)} ms`
    : "—";
}


function humanizeKey(key) {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function displayValue(value) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") {
    return Number.isFinite(value) ? value.toLocaleString() : "—";
  }
  return String(value);
}

function EvidenceValue({ value }) {
  if (Array.isArray(value)) {
    if (!value.length) return <span>None</span>;

    return (
      <ul className="resilience-evidence-nested-list">
        {value.map((item, index) => (
          <li key={index}>
            {typeof item === "object" && item !== null
              ? <EvidenceValue value={item} />
              : displayValue(item)}
          </li>
        ))}
      </ul>
    );
  }

  if (value && typeof value === "object") {
    return (
      <div className="resilience-evidence-nested">
        {Object.entries(value).map(([key, nestedValue]) => (
          <div className="resilience-evidence-nested-row" key={key}>
            <span>{humanizeKey(key)}</span>
            <EvidenceValue value={nestedValue} />
          </div>
        ))}
      </div>
    );
  }

  return <strong>{displayValue(value)}</strong>;
}

function EvidenceRows({ data }) {
  if (!data || typeof data !== "object") return null;

  return (
    <div className="resilience-evidence-list">
      {Object.entries(data).map(([key, value]) => (
        <div className="resilience-evidence-row" key={key}>
          <span>{humanizeKey(key)}</span>
          <EvidenceValue value={value} />
        </div>
      ))}
    </div>
  );
}

export default function ResilienceLab({ onFullScreenChange } = {}) {
  const [scenario, setScenario] = useState("Bank Server Failure");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedHistory, setSelectedHistory] = useState(null);

  useEffect(() => {
    onFullScreenChange?.(Boolean(selectedHistory));
  }, [selectedHistory, onFullScreenChange]);

  const [history, setHistory] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [runCount, setRunCount] = useState(0);

  const selected = scenarios.find((item) => item.name === scenario);
  const ScenarioIcon = selected?.icon || Server;

  const loadHealth = useCallback(async () => {
    try {
      const data = await apiRequest("/resilience/health");
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err.message || "Unable to connect to the backend.");
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const data = await apiRequest("/resilience/history?limit=100");
      setHistory(Array.isArray(data.runs) ? data.runs : []);
      setRunCount(data.total_count || 0);
    } catch (err) {
      setError(err.message || "Unable to load test history.");
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);
      await Promise.all([loadHealth(), loadHistory()]);
      if (active) setLoading(false);
    }

    initialize();

    return () => {
      active = false;
    };
  }, [loadHealth, loadHistory]);

  const runTest = async () => {
    if (running) return;

    setRunning(true);
    setResult(null);
    setError("");

    const requestStarted = performance.now();

    try {
      const data = await apiRequest("/resilience/run", {
        method: "POST",
        body: JSON.stringify({ scenario })
      });

      const roundTripMs = performance.now() - requestStarted;
      const test = data.test;

      if (!test) {
        throw new Error("The backend returned no test result.");
      }

      const enrichedTest = {
        ...test,
        client_round_trip_ms: roundTripMs,
        scope: data.scope
      };

      setResult(enrichedTest);
      await Promise.all([loadHistory(), loadHealth()]);
    } catch (err) {
      setError(
        err.status === 401
          ? "Your session has expired. Please sign in again."
          : err.status === 403
            ? "Your account does not have permission to run this test."
            : err.message || "The resilience test failed."
      );
    } finally {
      setRunning(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError("");
    setScenario("Bank Server Failure");
  };

  const passedCount = history.filter(
    (item) => item.status === "PASSED"
  ).length;

  const failedCount = history.filter(
    (item) => item.status !== "PASSED"
  ).length;

  const latestHistory = [...history].sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  if (selectedHistory) {
    return (
      <div className="resilience-history-full-page">
        <div className="resilience-history-full-page-inner">
          <button
            type="button"
            className="resilience-report-back"
            onClick={() => setSelectedHistory(null)}
          >
            ← Back to Resilience Lab
          </button>

          <div className="resilience-history-report">
            <div className="resilience-history-report-heading">
              <div>
                <span>HISTORICAL TEST REPORT</span>
                <h3>{selectedHistory.scenario}</h3>
                <p>{formatDate(selectedHistory.created_at)}</p>
              </div>
            </div>

            <div className="result-row">
              <span>Test Status</span>
              <strong>{selectedHistory.status}</strong>
            </div>
            <div className="result-row">
              <span>Execution Duration</span>
              <strong>{formatMs(selectedHistory.duration_ms)}</strong>
            </div>
            <div className="result-row">
              <span>Recovery Time</span>
              <strong>{formatMs(selectedHistory.recovery_ms)}</strong>
            </div>

            {selectedHistory.metrics && (
              <details className="resilience-result-details" open>
                <summary><Gauge size={16} /> Measured Metrics</summary>
                <EvidenceRows data={selectedHistory.metrics} />
              </details>
            )}

            {selectedHistory.results && (
              <details className="resilience-result-details" open>
                <summary><ShieldCheck size={16} /> Test Evidence</summary>
                <EvidenceRows data={selectedHistory.results} />
              </details>
            )}

            {selectedHistory.error_message && (
              <div className="resilience-history-error">
                {selectedHistory.error_message}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="resilience-page">
      <div className="resilience-header">
        <div>
          <span className="resilience-tag">
            UPI TWIN / SYSTEM RELIABILITY
          </span>
          <h1>Resilience Lab</h1>
          <p>
            Execute isolated resilience tests and inspect measured
            backend responses, recovery results and persistent history.
          </p>
        </div>

        <div className="resilience-status">
          <span className="status-dot" />
          {health?.status === "healthy"
            ? "BACKEND CONNECTED"
            : health?.status === "degraded"
              ? "BACKEND DEGRADED"
              : "CHECKING BACKEND"}
        </div>
      </div>

      <div className="resilience-notice">
        <div className="resilience-notice-icon">
          <ShieldCheck size={22} />
        </div>
        <div>
          <strong>Isolated Resilience Testing</strong>
          <p>
            Tests run through your authenticated DT-UPI backend.
            Destructive tests must remain isolated. No real UPI payments,
            bank servers or external payment gateways are interrupted.
          </p>
        </div>
      </div>

      {error && (
        <div className="scenario-info" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="resilience-stats">
        <div className="resilience-card">
          <div className="resilience-card-top">
            <span>Backend Status</span>
            <Server className="blue" size={21} />
          </div>
          <h2>{health?.status || "—"}</h2>
          <small>Authenticated API health check</small>
        </div>

        <div className="resilience-card">
          <div className="resilience-card-top">
            <span>Database</span>
            <Database className="green" size={21} />
          </div>
          <h2>{health?.checks?.database || "—"}</h2>
          <small>Backend database connectivity</small>
        </div>

        <div className="resilience-card">
          <div className="resilience-card-top">
            <span>AI Model</span>
            <Activity className="purple" size={21} />
          </div>
          <h2>{health?.checks?.ai_model || "—"}</h2>
          <small>{health?.model_name || "Model status unavailable"}</small>
        </div>

        <div className="resilience-card">
          <div className="resilience-card-top">
            <span>Tests Recorded</span>
            <Gauge className="orange" size={21} />
          </div>
          <h2>{runCount}</h2>
          <small>Persistent backend history</small>
        </div>
      </div>

      <div className="resilience-workspace">
        <section className="resilience-panel">
          <div className="resilience-panel-heading">
            <div>
              <span>CHAOS ENGINEERING / TEST CONFIGURATION</span>
              <h2>Failure Configuration</h2>
            </div>
            <Zap size={22} />
          </div>

          <label className="resilience-label">
            Select Failure Scenario
          </label>

          <div className="resilience-scenario-list">
            {scenarios.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.name}
                  className={`resilience-scenario ${
                    scenario === item.name ? "selected" : ""
                  }`}
                  onClick={() => setScenario(item.name)}
                  disabled={running}
                >
                  <div className="resilience-scenario-icon">
                    <Icon size={19} />
                  </div>
                  <div className="resilience-scenario-info">
                    <strong>{item.name}</strong>
                    <span>{item.description}</span>
                  </div>
                  <ArrowRight size={16} />
                </button>
              );
            })}
          </div>

          <div className="scenario-info">
            <AlertTriangle size={18} />
            <span>
              Tests use isolated adapters. Real banking and gateway
              integrations require authorized sandbox connections.
            </span>
          </div>

          <div className="resilience-actions">
            <button
              className="resilience-run"
              onClick={runTest}
              disabled={running || loading}
            >
              {running
                ? <LoaderCircle size={17} className="resilience-spinner" />
                : <Play size={17} />}
              {running ? "Executing Backend Test..." : "Run Resilience Test"}
            </button>

            <button
              className="reset-button"
              onClick={reset}
              disabled={running}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
        </section>

        <section className="resilience-panel results-panel">
          <div className="resilience-panel-heading">
            <div>
              <span>BLUE TEAM / RECOVERY ANALYSIS</span>
              <h2>Recovery Intelligence</h2>
            </div>
            <RefreshCw size={22} />
          </div>

          {!result && !running && (
            <div className="empty-result">
              <div className="empty-result-icon">
                <ShieldCheck size={34} />
              </div>
              <h3>Awaiting Test Execution</h3>
              <p>Run a backend test to inspect its actual response.</p>
            </div>
          )}

          {running && (
            <div className="empty-result resilience-running">
              <div className="empty-result-icon">
                <Activity size={34} />
              </div>
              <h3>Executing Resilience Test...</h3>
              <p>Waiting for the authenticated backend response.</p>
              <div className="resilience-progress">
                <div />
              </div>
            </div>
          )}

          {result && (
            <div className="recovery-result">
              <div className={
                result.status === "PASSED"
                  ? "recovery-success"
                  : "scenario-info"
              }>
                {result.status === "PASSED"
                  ? <CheckCircle2 size={25} />
                  : <XCircle size={25} />}
                <div>
                  <strong>
                    {result.status === "PASSED"
                      ? "Test Passed"
                      : `Test ${result.status || "Completed"}`}
                  </strong>
                  <span>Result returned by the backend</span>
                </div>
              </div>

              <div className="result-row">
                <span>Scenario</span>
                <strong>{result.scenario}</strong>
              </div>

              <div className="result-row">
                <span>Test Status</span>
                <strong>{result.status || "—"}</strong>
              </div>

              <div className="result-row">
                <span>Execution Time</span>
                <strong>{formatMs(result.duration_ms)}</strong>
              </div>

              <div className="result-row">
                <span>Recovery Time</span>
                <strong>{formatMs(result.recovery_ms)}</strong>
              </div>

              <div className="result-row">
                <span>Browser-to-Backend Round Trip</span>
                <strong>{formatMs(result.client_round_trip_ms)}</strong>
              </div>

              <div className="result-row">
                <span>Recorded At</span>
                <strong>{formatDate(result.created_at)}</strong>
              </div>

              <div className="result-row">
                <span>Fault Detected</span>
                <strong>
                  {result.metrics?.fault_detected ? "Yes" : "No"}
                </strong>
              </div>

              <div className="result-row">
                <span>Fallback Successful</span>
                <strong>
                  {result.metrics?.fallback_successful ? "Yes" : "No"}
                </strong>
              </div>

              {result.metrics && (
                <details className="resilience-result-details" open>
                  <summary>
                    <Gauge size={16} />
                    Measured Metrics
                  </summary>
                  <EvidenceRows data={result.metrics} />
                </details>
              )}

              {result.results && (
                <details className="resilience-result-details" open>
                  <summary>
                    <ShieldCheck size={16} />
                    Test Evidence
                  </summary>
                  <EvidenceRows data={result.results} />
                </details>
              )}
            </div>
          )}

          <div className="resilience-footer">
            <span>Execution Engine</span>
            <strong>DT-UPI FastAPI Backend</strong>
          </div>
        </section>
      </div>

      <section className="resilience-panel resilience-architecture">
        <div className="resilience-panel-heading">
          <div>
            <span>TEST ENVIRONMENT</span>
            <h2>Resilience Components</h2>
          </div>
          <Network size={22} />
        </div>

        <div className="resilience-node-grid">
          {[
            {
              name: "Bank Adapter",
              count: "Isolated bank failure test",
              icon: Server,
              run: latestHistory.find((item) =>
                item.scenario === "Bank Server Failure" ||
                item.scenario === "Multiple Node Failure"
              ),
              baseline: null
            },
            {
              name: "HTTP Measurement",
              count: "Local HTTP latency and recovery",
              icon: Network,
              run: latestHistory.find((item) => item.scenario === "Network Latency Spike"),
              baseline: null
            },
            {
              name: "SQLite Database",
              count: "Application database health",
              icon: Database,
              run: latestHistory.find((item) => item.scenario === "Database Connection Failure"),
              baseline: null
            },
            {
              name: "Gateway Adapter",
              count: "Isolated gateway retry test",
              icon: Cloud,
              run: latestHistory.find((item) =>
                item.scenario === "Payment Gateway Outage" ||
                item.scenario === "Multiple Node Failure"
              ),
              baseline: null
            }
          ].map((node) => {
            const Icon = node.icon;
            const status = node.baseline ||
              (node.run
                ? node.run.status === "PASSED" ? "Passed" : "Failed"
                : "Not tested");

            const statusClass = status.toLowerCase().replace(/\s+/g, "-");

            return (
              <div className="resilience-node" key={node.name}>
                <div className="resilience-node-icon">
                  <Icon size={21} />
                </div>
                <div className="resilience-node-info">
                  <strong>{node.name}</strong>
                  <span>{node.count}</span>
                  {node.run && (
                    <small>
                      Last test: {formatDate(node.run.created_at)}
                    </small>
                  )}
                </div>
                <span className={`resilience-node-status status-${statusClass}`}>
                  {status}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="resilience-panel resilience-history">
        <div className="resilience-panel-heading">
          <div>
            <span>PERSISTENT ACTIVITY</span>
            <h2>Failure Test History</h2>
          </div>
          <History size={22} />
        </div>

        <div className="result-row">
          <span>Passed tests</span>
          <strong>{passedCount}</strong>
        </div>
        <div className="result-row">
          <span>Failed or errored tests</span>
          <strong>{failedCount}</strong>
        </div>

        {loading ? (
          <div className="resilience-history-empty">
            <LoaderCircle size={23} />
            <strong>Loading persistent history...</strong>
          </div>
        ) : history.length === 0 ? (
          <div className="resilience-history-empty">
            <Clock size={23} />
            <strong>No recorded tests yet</strong>
            <p>Execute a scenario to create a database history record.</p>
          </div>
        ) : (
          history.map((item) => (
            <button
              type="button"
              className="resilience-history-row resilience-history-row-button"
              key={item.id}
              onClick={() => setSelectedHistory(item)}
              aria-label={`Open ${item.scenario} test report`}
            >
              <span className="resilience-history-icon">
                {item.status === "PASSED"
                  ? <CheckCircle2 size={18} />
                  : <XCircle size={18} />}
              </span>
              <span className="resilience-history-info">
                <strong>{item.scenario}</strong>
                <span>{formatDate(item.created_at)}</span>
              </span>
              <strong className="resilience-history-score">
                {formatMs(item.duration_ms)}
              </strong>
              <span className="resilience-history-status">
                {item.status}
              </span>
              <span className="resilience-history-open">View report →</span>
            </button>
          ))
        )}
      </section>

      <div className="resilience-disclaimer">
        <AlertTriangle size={16} />
        Results reflect the backend test implementation. Isolated adapter
        simulations are not proof of recovery from real external bank or
        payment-gateway outages.
      </div>
    </div>
  );
}
