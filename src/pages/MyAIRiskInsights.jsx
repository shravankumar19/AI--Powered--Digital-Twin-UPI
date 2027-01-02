import { API_BASE as API } from "../config/api.js";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
  X
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from "recharts";

import "./MyAIRiskInsights.css";



const COLORS = {
  APPROVE: "#16a477",
  REVIEW: "#e9a23b",
  BLOCK: "#e45d68"
};

const money = value =>
  "₹" + Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

const getDecision = transaction =>
  String(transaction.decision || "UNKNOWN").toUpperCase();

const getRisk = transaction =>
  Math.min(100, Math.max(0, Number(transaction.risk_percentage || 0)));

const getDate = transaction =>
  transaction.created_at ||
  transaction.timestamp ||
  transaction.transaction_date ||
  transaction.date ||
  null;

export default function MyAIRiskInsights() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  useEffect(() => {
    if (!selectedTransaction) return;

    const handleEscape = event => {
      if (event.key === "Escape") setSelectedTransaction(null);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [selectedTransaction]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/my/transactions`, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Your session has expired. Please log in again."
            : "Unable to retrieve your transaction intelligence."
        );
      }

      const data = await response.json();

      setTransactions(
        Array.isArray(data.transactions) ? data.transactions : []
      );

      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || "Unable to connect to DT-UPI.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metrics = useMemo(() => {
    const approved = transactions.filter(t => getDecision(t) === "APPROVE");
    const review = transactions.filter(t => getDecision(t) === "REVIEW");
    const blocked = transactions.filter(t => getDecision(t) === "BLOCK");
    const highRisk = transactions.filter(t => getRisk(t) >= 70);

    const totalRisk = transactions.reduce(
      (sum, t) => sum + getRisk(t), 0
    );

    const totalAmount = transactions.reduce(
      (sum, t) => sum + Number(t.amount || 0), 0
    );

    const averageRisk = transactions.length
      ? totalRisk / transactions.length
      : 0;

    const averageAmount = transactions.length
      ? totalAmount / transactions.length
      : 0;

    return {
      total: transactions.length,
      approved,
      review,
      blocked,
      highRisk,
      totalAmount,
      averageRisk,
      averageAmount,
      approvalRate: transactions.length
        ? approved.length / transactions.length * 100
        : 0
    };
  }, [transactions]);

  const distribution = [
    { name: "Approved", value: metrics.approved.length, color: COLORS.APPROVE },
    { name: "Review", value: metrics.review.length, color: COLORS.REVIEW },
    { name: "Blocked", value: metrics.blocked.length, color: COLORS.BLOCK }
  ];

  const riskDistribution = useMemo(() => [
    {
      range: "Low",
      count: transactions.filter(t => getRisk(t) < 30).length
    },
    {
      range: "Moderate",
      count: transactions.filter(t => getRisk(t) >= 30 && getRisk(t) < 70).length
    },
    {
      range: "High",
      count: transactions.filter(t => getRisk(t) >= 70).length
    }
  ], [transactions]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => {
        const dateA = getDate(a) ? new Date(getDate(a)).getTime() : 0;
        const dateB = getDate(b) ? new Date(getDate(b)).getTime() : 0;
        return dateB - dateA;
      })
      .filter(t => {
        const decision = getDecision(t);
        const matchesFilter = filter === "ALL" || decision === filter;

        const searchable = [
          t.merchant,
          t.recipient,
          t.receiver,
          t.transaction_id,
          t.id,
          decision
        ].join(" ").toLowerCase();

        return matchesFilter &&
          searchable.includes(search.toLowerCase());
      })
      .slice(0, 8);
  }, [transactions, filter, search]);

  const recommendations = useMemo(() => {
    const items = [];

    if (metrics.highRisk.length > 0) {
      items.push({
        level: "critical",
        title: "Elevated transaction risk detected",
        message: `${metrics.highRisk.length} recorded transactions have risk scores of 70% or higher.`,
        icon: AlertTriangle
      });
    }

    if (metrics.review.length > 0) {
      items.push({
        level: "warning",
        title: "Manual review recommended",
        message: `${metrics.review.length} ${metrics.review.length === 1 ? "transaction was" : "transactions were"} classified for further review.`,
        icon: Clock
      });
    }

    if (metrics.blocked.length > 0) {
      items.push({
        level: "warning",
        title: "Blocked activity recorded",
        message: `${metrics.blocked.length} ${metrics.blocked.length === 1 ? "transaction received" : "transactions received"} a BLOCK decision from the model.`,
        icon: ShieldAlert
      });
    }

    if (!items.length && transactions.length) {
      items.push({
        level: "success",
        title: "No elevated risk indicators",
        message: "No transactions currently meet the configured high-risk threshold.",
        icon: ShieldCheck
      });
    }

    return items;
  }, [metrics, transactions.length]);

  const exportCSV = () => {
    const headers = [
      "Transaction ID",
      "Merchant",
      "Amount",
      "Risk Percentage",
      "Decision",
      "Date"
    ];

    const rows = transactions.map(t => [
      t.transaction_id || t.id || "",
      t.merchant || t.recipient || t.receiver || "",
      t.amount || 0,
      getRisk(t),
      getDecision(t),
      getDate(t) || ""
    ]);

    const csv = [headers, ...rows]
      .map(row =>
        row.map(value =>
          `"${String(value).replace(/"/g, '""')}"`
        ).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "DT-UPI-Risk-Insights.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const stats = [
    {
      label: "Total transactions",
      value: metrics.total,
      icon: Activity,
      color: "purple",
      note: "Recorded activity"
    },
    {
      label: "Approved transactions",
      value: metrics.approved.length,
      icon: CheckCircle2,
      color: "green",
      note: "Model APPROVE decisions"
    },
    {
      label: "Average risk score",
      value: `${metrics.averageRisk.toFixed(1)}%`,
      icon: BrainCircuit,
      color: "blue",
      note: "Model risk output"
    },
    {
      label: "High-risk transactions",
      value: metrics.highRisk.length,
      icon: AlertTriangle,
      color: "orange",
      note: "Risk score ≥ 70%"
    },
    {
      label: "Blocked transactions",
      value: metrics.blocked.length,
      icon: ShieldAlert,
      color: "red",
      note: "Model BLOCK decisions"
    }
  ];

  return (
    <main className="risk-page">

      <header className="risk-header">
        <div>
          <div className="risk-eyebrow">
            <Sparkles size={15} />
            DT-UPI / PERSONAL INTELLIGENCE
          </div>

          <h1>AI Risk Intelligence</h1>

          <p>
            Advanced transaction monitoring, risk assessment and
            personalized payment security intelligence.
          </p>

          <div className="risk-live-status">
            <span className="risk-live-dot" />
            PERSONAL DATA MONITORING
            {lastUpdated && (
              <span>
                · Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        <div className="risk-header-actions">
          <button
            className="risk-secondary-btn"
            onClick={exportCSV}
            disabled={!transactions.length}
          >
            <Download size={17} />
            Export report
          </button>

          <button
            className="risk-primary-btn"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "risk-spinning" : ""}
            />
            {loading ? "Refreshing..." : "Refresh data"}
          </button>
        </div>
      </header>

      {error && (
        <div className="risk-error">
          <AlertTriangle size={19} />
          <span>{error}</span>
          <button onClick={loadData}>Retry</button>
        </div>
      )}

      <section className="risk-stats">
        {stats.map(({ label, value, icon: Icon, color, note }) => (
          <article className="risk-stat-card" key={label}>
            <div className={`risk-stat-icon ${color}`}>
              <Icon size={22} />
            </div>

            <p>{label}</p>

            <h2>{loading ? "—" : value}</h2>

            <span>{note}</span>
          </article>
        ))}
      </section>

      <section className="risk-overview-grid">

        <article className="risk-panel risk-main-panel">
          <div className="risk-panel-heading">
            <div>
              <span className="risk-section-label">PERFORMANCE OVERVIEW</span>
              <h2>Transaction decision analysis</h2>
              <p>Distribution of your recorded model decisions.</p>
            </div>
            <Activity size={22} />
          </div>

          {loading ? (
            <p className="risk-muted">Loading analysis...</p>
          ) : metrics.total === 0 ? (
            <div className="risk-empty">
              <BrainCircuit size={36} />
              <h3>Awaiting transaction data</h3>
              <p>Run a simulation to populate your intelligence dashboard.</p>
            </div>
          ) : (
            <div className="risk-chart-layout">
              <div className="risk-donut">
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie
                      data={distribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={66}
                      outerRadius={91}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {distribution.map(item => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>

                <div className="risk-donut-center">
                  <strong>{metrics.total}</strong>
                  <span>TRANSACTIONS</span>
                </div>
              </div>

              <div className="risk-legend">
                {distribution.map(item => (
                  <div className="risk-legend-item" key={item.name}>
                    <span
                      className="risk-legend-dot"
                      style={{ background: item.color }}
                    />
                    <span>{item.name}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}

                <div className="risk-approval-box">
                  <span>Approval rate</span>
                  <strong>{metrics.approvalRate.toFixed(1)}%</strong>
                </div>
              </div>
            </div>
          )}
        </article>

        <article className="risk-panel">
          <div className="risk-panel-heading">
            <div>
              <span className="risk-section-label">RISK DISTRIBUTION</span>
              <h2>Risk score analysis</h2>
              <p>Classification based on risk percentage.</p>
            </div>
            <ShieldCheck size={22} />
          </div>

          {loading ? (
            <p className="risk-muted">Loading...</p>
          ) : (
            <>
              <div className="risk-bar-chart">
                <ResponsiveContainer width="100%" height={205}>
                  <BarChart data={riskDistribution}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis dataKey="range" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Transactions"
                      radius={[7, 7, 0, 0]}
                      fill="#7765d8"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="risk-threshold-note">
                <ShieldCheck size={16} />
                High risk: 70% and above
              </div>
            </>
          )}
        </article>

      </section>

      <section className="risk-metrics-strip">
        <div>
          <Wallet size={21} />
          <span>Total transaction value</span>
          <strong>{loading ? "—" : money(metrics.totalAmount)}</strong>
        </div>

        <div>
          <TrendingUp size={21} />
          <span>Average transaction value</span>
          <strong>{loading ? "—" : money(metrics.averageAmount)}</strong>
        </div>

        <div>
          <Zap size={21} />
          <span>Transactions requiring review</span>
          <strong>{loading ? "—" : metrics.review.length}</strong>
        </div>
      </section>

      <section className="risk-panel">
        <div className="risk-panel-heading">
          <div>
            <span className="risk-section-label">TRANSACTION MONITORING</span>
            <h2>Recent risk activity</h2>
            <p>Review recorded transactions and their model decisions.</p>
          </div>
        </div>

        <div className="risk-table-controls">
          <div className="risk-search">
            <Search size={17} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search merchant or transaction..."
            />
          </div>

          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
            aria-label="Filter transactions"
          >
            <option value="ALL">All decisions</option>
            <option value="APPROVE">Approved</option>
            <option value="REVIEW">Review</option>
            <option value="BLOCK">Blocked</option>
          </select>
        </div>

        <div className="risk-table-wrap">
          <table className="risk-table">
            <thead>
              <tr>
                <th>TRANSACTION</th>
                <th>AMOUNT</th>
                <th>RISK SCORE</th>
                <th>DECISION</th>
                <th>DATE</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="risk-table-empty">
                    Loading transactions...
                  </td>
                </tr>
              ) : recentTransactions.length ? (
                recentTransactions.map((t, index) => {
                  const decision = getDecision(t);
                  const risk = getRisk(t);
                  const date = getDate(t);

                  return (
                    <tr
                      key={t.transaction_id || t.id || index}
                      className="risk-clickable-row"
                      tabIndex={0}
                      role="button"
                      aria-label={`Open transaction ${t.transaction_id || t.id || index}`}
                      onClick={() => setSelectedTransaction(t)}
                      onKeyDown={event => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedTransaction(t);
                        }
                      }}
                    >
                      <td>
                        <strong>
                          {t.merchant || t.recipient || t.receiver || "Unknown merchant"}
                        </strong>
                        <span className="risk-table-id">
                          {t.transaction_id || t.id || `Record ${index + 1}`}
                        </span>
                      </td>

                      <td>{money(t.amount)}</td>

                      <td>
                        <div className="risk-score-cell">
                          <strong>{risk.toFixed(1)}%</strong>
                          <div className="risk-mini-track">
                            <div
                              style={{
                                width: `${risk}%`,
                                background: risk >= 70
                                  ? "#e45d68"
                                  : risk >= 30
                                    ? "#e9a23b"
                                    : "#16a477"
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className={`risk-decision ${decision.toLowerCase()}`}>
                          {decision}
                        </span>
                      </td>

                      <td>
                        {date && !Number.isNaN(new Date(date).getTime())
                          ? new Date(date).toLocaleDateString("en-IN")
                          : "—"}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5" className="risk-table-empty">
                    No matching transactions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="risk-table-footnote">
          Showing up to 8 recent matching records from your transaction history.
        </p>
      </section>

      <section className="risk-panel">
        <div className="risk-panel-heading">
          <div className="risk-heading-icon green">
            <ShieldCheck size={21} />
          </div>
          <div>
            <span className="risk-section-label">PERSONAL SECURITY</span>
            <h2>Risk intelligence recommendations</h2>
            <p>Indicators derived from your recorded transaction decisions.</p>
          </div>
        </div>

        {loading ? (
          <p className="risk-muted">Analysing transaction indicators...</p>
        ) : metrics.total === 0 ? (
          <p className="risk-muted">
            Recommendations will appear after transaction activity is recorded.
          </p>
        ) : (
          recommendations.map((item, index) => {
            const Icon = item.icon;

            return (
              <div className={`risk-insight-item ${item.level}`} key={index}>
                <Icon size={21} />
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                </div>
              </div>
            );
          })
        )}

        <div className="risk-security-tip">
          <ShieldCheck size={19} />
          <div>
            <strong>Payment security reminder</strong>
            <p>
              Verify recipient details, protect authentication credentials
              and review transactions flagged by the model.
            </p>
          </div>
        </div>
      </section>

      <footer className="risk-footer">
        <span>DT-UPI</span>
        · Financial Transaction Intelligence
        · Research Simulation Environment
        <p>
          Risk indicators are model outputs, not guarantees of fraud
          detection or payment safety.
        </p>
      </footer>

    </main>
  );
}
