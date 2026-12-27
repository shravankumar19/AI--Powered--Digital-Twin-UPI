import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrainCircuit, ShieldCheck, Activity, Target, AlertTriangle, Cpu,
  Gauge, Network, Eye, Clock3, Layers3, ArrowRight, CircleDot,
  FlaskConical, RefreshCw, Database, CheckCircle2, XCircle,
  TrendingUp, Zap, Server, BarChart3
} from "lucide-react";
import "./AIIntelligence.css";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

const researchModules = [
  {
    name: "Graph Neural Networks",
    description: "Explore relationships between users, accounts and merchants to identify suspicious transaction networks.",
    icon: Network,
    status: "Planned"
  },
  {
    name: "Temporal Learning",
    description: "Study transaction sequences and behavioural changes over time.",
    icon: Clock3,
    status: "Planned"
  },
  {
    name: "Explainable AI",
    description: "Use feature-level explanations to make model decisions more understandable.",
    icon: Eye,
    status: "Integrated"
  },
  {
    name: "Concept Drift",
    description: "Study changes in transaction behaviour and model reliability over time.",
    icon: Activity,
    status: "Research"
  },
  {
    name: "Adversarial Learning",
    description: "Explore model robustness against manipulated or unusual transaction inputs.",
    icon: ShieldCheck,
    status: "Research"
  },
  {
    name: "Digital Twin Intelligence",
    description: "Explore virtual transaction-network behaviour and connected entity patterns.",
    icon: BrainCircuit,
    status: "Research"
  }
];

const pipeline = [
  {
    title: "Transaction Input",
    description: "Receives transaction data from the DT-UPI application.",
    icon: Database,
    status: "Application data"
  },
  {
    title: "Feature Engineering",
    description: "Prepares transaction features for the trained prediction model.",
    icon: Layers3,
    status: "Model pipeline"
  },
  {
    title: "XGBoost V1 Detection",
    description: "The trained XGBoost model estimates transaction fraud risk.",
    icon: BrainCircuit,
    status: "Backend integrated"
  },
  {
    title: "Risk Classification",
    description: "Applies configured thresholds to classify transaction risk.",
    icon: ShieldCheck,
    status: "Backend integrated"
  },
  {
    title: "SHAP Explanation",
    description: "Generates feature-level explanations for model predictions.",
    icon: Eye,
    status: "Backend integrated"
  }
];

function getTransactionList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.transactions)) return payload.transactions;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function normalizeDecision(transaction) {
  return String(transaction?.decision || transaction?.status || "")
    .trim()
    .toUpperCase();
}

function getRiskCounts(transactions) {
  return transactions.reduce(
    (counts, transaction) => {
      const decision = normalizeDecision(transaction);

      if (decision.includes("BLOCK")) counts.blocked += 1;
      else if (decision.includes("REVIEW")) counts.review += 1;
      else if (
        decision.includes("ALLOW") ||
        decision.includes("NORMAL") ||
        decision.includes("APPROVE")
      ) counts.normal += 1;
      else counts.other += 1;

      return counts;
    },
    { blocked: 0, review: 0, normal: 0, other: 0 }
  );
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

export default function AIIntelligence({ currentUser }) {
  const [activeTab, setActiveTab] = useState("Overview");
  const [health, setHealth] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [transactionError, setTransactionError] = useState("");

  const loadIntelligence = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);

    const healthRequest = fetch(`${API_BASE}/observability/health`, {
      credentials: "include",
      headers: { Accept: "application/json" }
    });

    const transactionRequest = fetch(`${API_BASE}/transactions`, {
      credentials: "include",
      headers: { Accept: "application/json" }
    });

    const [healthResult, transactionResult] = await Promise.allSettled([
      healthRequest,
      transactionRequest
    ]);

    if (healthResult.status === "fulfilled") {
      try {
        const response = healthResult.value;
        if (!response.ok) throw new Error(`Health endpoint returned ${response.status}`);
        const data = await response.json();
        setHealth(data);
        setHealthError("");
      } catch (error) {
        setHealth(null);
        setHealthError(error.message || "Unable to read model health.");
      }
    } else {
      setHealth(null);
      setHealthError(healthResult.reason?.message || "Backend health unavailable.");
    }

    if (transactionResult.status === "fulfilled") {
      try {
        const response = transactionResult.value;
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            throw new Error("Your session does not have permission to view global transactions.");
          }
          throw new Error(`Transactions endpoint returned ${response.status}`);
        }
        const data = await response.json();
        setTransactions(getTransactionList(data));
        setTransactionError("");
      } catch (error) {
        setTransactions([]);
        setTransactionError(error.message || "Unable to load transactions.");
      }
    } else {
      setTransactions([]);
      setTransactionError(transactionResult.reason?.message || "Transaction data unavailable.");
    }

    setLastUpdated(new Date());
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadIntelligence();
    const interval = window.setInterval(() => loadIntelligence(), 30000);
    return () => window.clearInterval(interval);
  }, [loadIntelligence]);

  const riskCounts = useMemo(
    () => getRiskCounts(transactions),
    [transactions]
  );

  const services = health?.services || {};
  const modelName = health?.model_name || "Model unavailable";
  const overallStatus = String(health?.status || "UNKNOWN").toUpperCase();
  const isHealthy = overallStatus === "HEALTHY";
  const shapAvailable = String(services?.explainability?.status || "").toUpperCase() === "HEALTHY";
  const serviceEntries = [
    ["API", services.api],
    ["Database", services.database],
    ["XGBoost Model", services.model],
    ["SHAP Explainability", services.explainability],
  ];
  const totalTransactions = transactions.length;
  const unresolvedCount = riskCounts.other;

  const metrics = [
    {
      name: "AI Detection Model",
      value: health ? modelName : "Unavailable",
      detail: healthError ? "Backend health check failed" : "Backend model identifier",
      icon: BrainCircuit,
      color: "blue"
    },
    {
      name: "Model Health",
      value: health ? (isHealthy ? "Healthy" : health.status || "Unknown") : "Unknown",
      detail: health ? "Backend health endpoint" : "Waiting for backend response",
      icon: Server,
      color: isHealthy ? "green" : "orange"
    },
    {
      name: "Transactions Monitored",
      value: totalTransactions.toLocaleString(),
      detail: transactionError ? "Transaction data unavailable" : "Records returned by backend",
      icon: Activity,
      color: "purple"
    },
    {
      name: "Explainability",
      value: shapAvailable ? "SHAP enabled" : "Not confirmed",
      detail: services?.explainability?.message || "No diagnostic received",
      icon: Eye,
      color: shapAvailable ? "green" : "orange"
    }
  ];

  const tabs = ["Overview", "Detection Pipeline", "Research Modules"];

  return (
    <div className="ai-page">
      <div className="ai-header">
        <div>
          <span className="ai-eyebrow">UPI TWIN / ARTIFICIAL INTELLIGENCE</span>
          <h1>AI Intelligence Centre</h1>
          <p>Monitor the deployed fraud detection model, transaction risk and explainability services.</p>
        </div>

        <div className="ai-header-actions">
          <span className={`ai-mode ${isHealthy ? "online" : "offline"}`}>
            <span />
            {isHealthy ? "BACKEND ONLINE" : "BACKEND STATUS UNKNOWN"}
          </span>
          <button className="ai-refresh" onClick={() => loadIntelligence(true)} disabled={refreshing}>
            <RefreshCw size={15} className={refreshing ? "ai-spinning" : ""} />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </div>

      <div className={`ai-banner ${isHealthy ? "healthy" : "warning"}`}>
        <div className="ai-banner-icon">
          {isHealthy ? <CheckCircle2 size={27} /> : <AlertTriangle size={27} />}
        </div>
        <div className="ai-banner-content">
          <strong>
            {isHealthy ? `${modelName} — Backend Connected` : "AI Backend Connection"}
          </strong>
          <p>
            {healthError
              ? healthError
              : `Health: ${overallStatus} · SHAP: ${services?.explainability?.status || "UNKNOWN"}`}
          </p>
        </div>
        <span className="ai-banner-label">
          {isHealthy ? "MODEL SERVICE HEALTHY" : "CHECK CONNECTION"}
        </span>
      </div>

      <div className="ai-metrics">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div className="ai-metric-card" key={metric.name}>
              <div className="ai-metric-top">
                <span>{metric.name}</span>
                <div className={`ai-metric-icon ${metric.color}`}>
                  <Icon size={20} />
                </div>
              </div>
              <h2 title={String(metric.value)}>{metric.value}</h2>
              <p>{metric.detail}</p>
            </div>
          );
        })}
      </div>

      <div className="ai-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Overview" && (
        <>
          <div className="ai-risk-grid">
            <div className="ai-risk-card">
              <div className="ai-risk-card-top"><span>Blocked</span><ShieldCheck size={19} /></div>
              <strong>{riskCounts.blocked.toLocaleString()}</strong>
              <small>Transactions marked BLOCK</small>
            </div>
            <div className="ai-risk-card review">
              <div className="ai-risk-card-top"><span>Under review</span><Eye size={19} /></div>
              <strong>{riskCounts.review.toLocaleString()}</strong>
              <small>Transactions marked REVIEW</small>
            </div>
            <div className="ai-risk-card normal">
              <div className="ai-risk-card-top"><span>Normal / allowed</span><CheckCircle2 size={19} /></div>
              <strong>{riskCounts.normal.toLocaleString()}</strong>
              <small>Transactions marked normal or allowed</small>
            </div>
            <div className="ai-risk-card other">
              <div className="ai-risk-card-top"><span>Other decisions</span><CircleDot size={19} /></div>
              <strong>{unresolvedCount.toLocaleString()}</strong>
              <small>Other or unclassified decisions</small>
            </div>
          </div>

          {transactionError && (
            <div className="ai-inline-error">
              <AlertTriangle size={17} />
              <span>{transactionError}</span>
            </div>
          )}

          <div className="ai-content-grid">
            <div className="ai-panel">
              <div className="ai-panel-heading">
                <div>
                  <h3>Detection Architecture</h3>
                  <p>Connected backend workflow and explainability</p>
                </div>
                <Network size={21} />
              </div>
              <div className="ai-architecture">
                {pipeline.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <div className="ai-pipeline-item" key={step.title}>
                      <div className="ai-pipeline-step">
                        <div className="ai-pipeline-icon"><Icon size={21} /></div>
                        <div className="ai-pipeline-text">
                          <strong>{step.title}</strong>
                          <span>{step.description}</span>
                        </div>
                        <span className="ai-step-status">{step.status}</span>
                      </div>
                      {index !== pipeline.length - 1 && (
                        <div className="ai-pipeline-connector"><ArrowRight size={16} /></div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ai-panel">
              <div className="ai-panel-heading">
                <div>
                  <h3>Model Health</h3>
                  <p>Live status from the backend health endpoint</p>
                </div>
                <Gauge size={21} />
              </div>
              <div className="ai-health">
                <div className={`ai-health-icon ${isHealthy ? "good" : ""}`}>
                  {isHealthy ? <CheckCircle2 size={29} /> : <AlertTriangle size={29} />}
                </div>
                <h2>{loading ? "Checking model..." : health ? (isHealthy ? "Service healthy" : "Service attention required") : "Status unavailable"}</h2>
                <p>
                  {healthError || (health
                    ? "This status is reported by the backend. It does not represent model accuracy or validation performance."
                    : "The application could not confirm the model service status.")}
                </p>
              </div>
              <div className="ai-performance">
                <div className="ai-performance-row"><span>Model</span><strong>{modelName}</strong></div>
                {serviceEntries.map(([name, service]) => (
                  <div className="ai-performance-row" key={name}>
                    <span>{name}</span>
                    <strong>
                      {service?.status || "UNKNOWN"}
                      {service?.latency_ms != null ? ` · ${service.latency_ms} ms` : ""}
                    </strong>
                  </div>
                ))}
                <div className="ai-performance-row"><span>Diagnostic Latency</span><strong>{health?.total_latency_ms != null ? `${health.total_latency_ms} ms` : "Unknown"}</strong></div>
                <div className="ai-performance-row"><span>Precision</span><strong>Not evaluated</strong></div>
                <div className="ai-performance-row"><span>Recall</span><strong>Not evaluated</strong></div>
                <div className="ai-performance-row"><span>F1 Score</span><strong>Not evaluated</strong></div>
                <div className="ai-performance-row"><span>Accuracy</span><strong>Not evaluated</strong></div>
              </div>
            </div>
          </div>

          <div className="ai-panel ai-recent-panel">
            <div className="ai-panel-heading">
              <div>
                <h3>Transaction Intelligence Feed</h3>
                <p>Latest records returned by the protected transactions endpoint</p>
              </div>
              <BarChart3 size={21} />
            </div>

            {loading ? (
              <div className="ai-empty"><RefreshCw size={18} /> Loading transaction records...</div>
            ) : transactions.length === 0 ? (
              <div className="ai-empty"><Database size={18} /> No transaction records available.</div>
            ) : (
              <div className="ai-table-wrap">
                <table className="ai-table">
                  <thead>
                    <tr>
                      <th>Transaction ID</th>
                      <th>Amount</th>
                      <th>Decision</th>
                      <th>Risk</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.slice(0, 8).map((transaction, index) => {
                      const decision = normalizeDecision(transaction) || "UNKNOWN";
                      const risk = transaction.risk_percentage ?? transaction.fraud_probability;
                      const riskValue = Number(risk);
                      return (
                        <tr
                          key={transaction.transaction_id || transaction.id || index}
                          className="ai-feed-clickable-row"
                          tabIndex={0}
                          role="button"
                          title="Click to open transaction receipt"
                          onClick={() => {
                            const transactionId = transaction.transaction_id || transaction.id;
                            if (!transactionId) return;
                            sessionStorage.setItem("dtupi_selected_transaction", String(transactionId));
                            window.dispatchEvent(new CustomEvent("dtupi:navigate", { detail: "Transactions" }));
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              event.currentTarget.click();
                            }
                          }}
                        >
                          <td>{transaction.transaction_id || transaction.id || "—"}</td>
                          <td>{transaction.amount == null ? "—" : `₹${Number(transaction.amount).toLocaleString("en-IN")}`}</td>
                          <td><span className={`ai-decision ${decision.toLowerCase()}`}>{decision}</span></td>
                          <td>{Number.isFinite(riskValue) ? `${(riskValue <= 1 ? riskValue * 100 : riskValue).toFixed(1)}%` : "—"}</td>
                          <td>{formatDate(transaction.timestamp || transaction.created_at)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "Detection Pipeline" && (
        <div className="ai-panel ai-tab-panel">
          <div className="ai-panel-heading">
            <div>
              <h3>Fraud Detection Pipeline</h3>
              <p>Backend-connected model workflow</p>
            </div>
            <Zap size={21} />
          </div>
          <div className="ai-expanded-pipeline">
            {pipeline.map((step, index) => {
              const Icon = step.icon;
              return (
                <div className="ai-expanded-step" key={step.title}>
                  <div className="ai-expanded-number">{String(index + 1).padStart(2, "0")}</div>
                  <div className="ai-expanded-icon"><Icon size={22} /></div>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.description}</p>
                    <span>{step.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="ai-research-note">
            <div className="ai-note-icon"><Activity size={21} /></div>
            <div>
              <strong>Runtime refresh</strong>
              <p>Backend health and transaction records refresh automatically every 30 seconds. Use Refresh to request an immediate update.</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === "Research Modules" && (
        <>
          <div className="ai-research-grid">
            {researchModules.map((module) => {
              const Icon = module.icon;
              return (
                <div className="ai-research-card" key={module.name}>
                  <div className="ai-research-top">
                    <div className="ai-research-icon"><Icon size={21} /></div>
                    <span className={`ai-research-status ${module.status.toLowerCase()}`}>{module.status}</span>
                  </div>
                  <h3>{module.name}</h3>
                  <p>{module.description}</p>
                  <div className="ai-research-bottom">
                    <FlaskConical size={15} />
                    {module.status === "Integrated" ? "Backend capability" : "Research direction"}
                    <CircleDot size={12} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="ai-research-note">
            <div className="ai-note-icon"><ShieldCheck size={21} /></div>
            <div>
              <strong>Research and implementation roadmap</strong>
              <p>SHAP explainability is reported by the current backend health endpoint. Other research modules are proposed directions and are not represented as completed or validated capabilities.</p>
            </div>
          </div>
        </>
      )}

      <div className="ai-footer">
        <span><Activity size={14} /> Auto-refresh: 30 seconds</span>
        <span><Clock3 size={14} /> Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : "Waiting..."}</span>
        <span><TrendingUp size={14} /> {currentUser?.role || "Authorized user"}</span>
      </div>
    </div>
  );
}
