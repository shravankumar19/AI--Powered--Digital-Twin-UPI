import { API_BASE as API_URL } from "../config/api.js";

import { useEffect, useMemo, useState } from "react";

import {
  Activity,
  ShieldCheck,
  Network,
  BrainCircuit,
  ArrowUpRight,
  AlertTriangle,
  Users,
  LockKeyhole,
  UserCircle,
  Search,
  ChartNoAxesCombined,
} from "lucide-react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import "./Dashboard.css";



export default function Dashboard({ currentUser }) {
  const role = currentUser?.role?.toLowerCase() || "simulation_user";

  const [transactions, setTransactions] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(role !== "simulation_user");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    if (role === "simulation_user" || role === "user") {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    async function fetchDashboardData() {
      try {
        setError("");

        const transactionResponse = await fetch(
  `${API_URL}/transactions`,
  { credentials: "include" }
);

        if (!transactionResponse.ok) {
          throw new Error(
            `Transaction request failed (${transactionResponse.status}).`
          );
        }

        const transactionData = await transactionResponse.json();

        if (!Array.isArray(transactionData)) {
          throw new Error("Invalid transaction data received.");
        }

        let userData = [];

        if (role === "admin") {
          const userResponse = await fetch(
            `${API_URL}/admin/users`,
            { credentials: "include" }
          );

          if (!userResponse.ok) {
            throw new Error(
              `User management request failed (${userResponse.status}).`
            );
          }

          userData = await userResponse.json();

          if (!Array.isArray(userData)) {
            throw new Error("Invalid user data received.");
          }
        }

        if (active) {
          setTransactions(transactionData);
          setUsers(userData);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Backend connection failed.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchDashboardData();

    const interval = setInterval(fetchDashboardData, 15000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [role]);

  const totalTransactions = transactions.length;

  const approvedCount = transactions.filter(
    (tx) => tx.decision === "APPROVE"
  ).length;

  const reviewCount = transactions.filter(
    (tx) => tx.decision === "REVIEW"
  ).length;

  const blockedCount = transactions.filter(
    (tx) => tx.decision === "BLOCK"
  ).length;

  const uniqueMerchants = new Set(
    transactions.map((tx) => tx.merchant).filter(Boolean)
  ).size;

  const activeUsers = users.filter(
    (user) => user.status === "ACTIVE"
  ).length;

  const chartData = useMemo(() => {
    const grouped = new Map();

    transactions.forEach((tx) => {
      const date = new Date(tx.timestamp);

      if (Number.isNaN(date.getTime())) return;

      const minuteTimestamp =
        Math.floor(date.getTime() / 60000) * 60000;

      grouped.set(
        minuteTimestamp,
        (grouped.get(minuteTimestamp) || 0) + 1
      );
    });

    return Array.from(grouped.entries())
      .sort(([timeA], [timeB]) => timeA - timeB)
      .slice(-7)
      .map(([timestamp, count]) => ({
        time: new Date(timestamp).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        transactions: count,
      }));
  }, [transactions]);

  const renderChart = () => (
    <div className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h3>Transaction Activity</h3>
          <p>Activity from saved AI transaction records</p>
        </div>

        <span className="live-label">● DATABASE DATA</span>
      </div>

      <div className="chart-container">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient
                  id="transactionGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#5577e5"
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="95%"
                    stopColor="#5577e5"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="#e6ebf2"
                strokeDasharray="4 4"
              />

              <XAxis dataKey="time" stroke="#8994a7" />
              <YAxis stroke="#8994a7" allowDecimals={false} />

              <Tooltip
                contentStyle={{
                  background: "#ffffff",
                  border: "1px solid #e6ebf2",
                  borderRadius: "9px",
                  color: "#263449",
                }}
              />

              <Area
                type="monotone"
                dataKey="transactions"
                stroke="#5577e5"
                strokeWidth={3}
                fill="url(#transactionGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="network-placeholder">
            <Activity size={40} />
            <p>
              {loading
                ? "Loading transaction activity..."
                : "No saved transaction activity available."}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  // ADMIN DASHBOARD
  if (role === "admin") {
    const adminStats = [
      { title: "Total Transactions", value: totalTransactions, icon: Activity, description: "Saved transaction records", tone: "blue" },
      { title: "Registered Users", value: users.length, icon: Users, description: "Accounts on the platform", tone: "purple" },
      { title: "Active Users", value: activeUsers, icon: UserCircle, description: "Currently active accounts", tone: "green" },
      { title: "Approved", value: approvedCount, icon: ShieldCheck, description: "Transactions approved", tone: "green" },
      { title: "Under Review", value: reviewCount, icon: Search, description: "Transactions requiring review", tone: "amber" },
      { title: "Blocked", value: blockedCount, icon: LockKeyhole, description: "Transactions blocked", tone: "red" },
    ];

    const decisions = [
      { label: "Approved", count: approvedCount, color: "approved" },
      { label: "Under Review", count: reviewCount, color: "review" },
      { label: "Blocked", count: blockedCount, color: "blocked" },
    ];

    const recentTransactions = [...transactions]
      .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
      .slice(0, 6);

    return (
      <div className="page-content admin-dashboard">
        <div className="admin-welcome">
          <div>
            <p className="eyebrow">SYSTEM ADMINISTRATION</p>
            <h1>Admin Command Centre</h1>
            <p className="subtitle">
              A clear overview of platform activity, transaction decisions and user access.
            </p>
          </div>
          <div className={`admin-connection ${error ? "is-error" : ""}`}>
            <span className="admin-connection-dot" />
            {error ? "Connection issue" : loading ? "Loading data" : "Dashboard connected"}
          </div>
        </div>

        {error && (
          <div className="admin-error">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="admin-section-heading">
          <div>
            <h2>Platform overview</h2>
            <p>Live figures from the saved backend records</p>
          </div>
          <span className="admin-refresh-label">
            <Activity size={14} /> Refreshes every 15 seconds
          </span>
        </div>

        <div className="admin-stats-grid">
          {adminStats.map((item) => {
            const Icon = item.icon;
            return (
              <div className="admin-stat-card" key={item.title}>
                <div className={`admin-stat-icon ${item.tone}`}>
                  <Icon size={20} />
                </div>
                <div className="admin-stat-label">{item.title}</div>
                <div className="admin-stat-value">
                  {loading ? "—" : item.value.toLocaleString("en-IN")}
                </div>
                <div className="admin-stat-description">{item.description}</div>
              </div>
            );
          })}
        </div>

        <div className="admin-section-heading admin-section-spaced">
          <div>
            <h2>Transaction intelligence</h2>
            <p>Understand transaction activity and AI decisions</p>
          </div>
        </div>

        <div className="admin-primary-grid">
          <div className="panel chart-panel admin-chart-panel">
            {renderChart()}
          </div>

          <div className="panel admin-decision-panel">
            <div className="admin-panel-heading">
              <div>
                <h3>Decision breakdown</h3>
                <p>Distribution across saved transactions</p>
              </div>
              <ShieldCheck size={21} />
            </div>

            <div className="admin-decision-total">
              <strong>{loading ? "—" : totalTransactions.toLocaleString("en-IN")}</strong>
              <span>Total records</span>
            </div>

            <div className="admin-decision-list">
              {decisions.map((item) => {
                const percentage = totalTransactions
                  ? (item.count / totalTransactions) * 100
                  : 0;

                return (
                  <div className="admin-decision-item" key={item.label}>
                    <div className="admin-decision-meta">
                      <span><i className={`admin-decision-dot ${item.color}`} />{item.label}</span>
                      <strong>{loading ? "—" : item.count.toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="admin-progress-track">
                      <div
                        className={`admin-progress-fill ${item.color}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="admin-decision-percent">
                      {loading ? "—" : `${percentage.toFixed(1)}%`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="admin-secondary-grid">
          <div className="panel admin-recent-panel">
            <div className="admin-panel-heading">
              <div>
                <h3>Recent transactions</h3>
                <p>Latest records received from the backend</p>
              </div>
              <Activity size={20} />
            </div>

            {recentTransactions.length > 0 ? (
              <div className="admin-recent-list">
                {recentTransactions.map((tx, index) => {
                  const date = new Date(tx.timestamp);
                  const timeLabel = Number.isNaN(date.getTime())
                    ? "Time unavailable"
                    : date.toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      });

                  const decision = String(tx.decision || "UNKNOWN").toUpperCase();

                  return (
                    <div className="admin-recent-row" key={tx.id || tx.transaction_id || `${tx.timestamp}-${index}`}>
                      <div className="admin-recent-icon"><Activity size={17} /></div>
                      <div className="admin-recent-details">
                        <strong>{tx.merchant || "Unknown merchant"}</strong>
                        <span>{timeLabel}</span>
                      </div>
                      <span className={`admin-decision-badge ${decision.toLowerCase()}`}>
                        {decision}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="admin-empty-state">
                {loading ? "Loading recent transactions..." : "No transaction records available yet."}
              </div>
            )}
          </div>

          <div className="panel admin-access-panel">
            <div className="admin-panel-heading">
              <div>
                <h3>User administration</h3>
                <p>Account access overview</p>
              </div>
              <Users size={21} />
            </div>

            <div className="admin-user-summary">
              <div>
                <span>Total registered accounts</span>
                <strong>{loading ? "—" : users.length.toLocaleString("en-IN")}</strong>
              </div>
              <div>
                <span>Active accounts</span>
                <strong>{loading ? "—" : activeUsers.toLocaleString("en-IN")}</strong>
              </div>
              <div>
                <span>Other account statuses</span>
                <strong>{loading ? "—" : Math.max(0, users.length - activeUsers).toLocaleString("en-IN")}</strong>
              </div>
            </div>

            <div className="admin-access-note">
              <LockKeyhole size={18} />
              <p>Manage user roles and account status from the User Management section.</p>
            </div>

            <div className="admin-model-note">
              <BrainCircuit size={19} />
              <div>
                <strong>AI prediction engine</strong>
                <span>XGBoost model · SHAP explainability</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }


  // FRAUD ANALYST DASHBOARD
  if (role === "fraud_analyst") {
    const getRisk = (tx) => {
      const value = Number(tx.risk_percentage ?? (
        Number(tx.fraud_probability || 0) * 100
      ));
      return Number.isFinite(value) ? value : 0;
    };

    const suspicious = transactions.filter(
      (tx) => tx.decision === "REVIEW" || tx.decision === "BLOCK"
    );

    const highRisk = transactions.filter((tx) => getRisk(tx) >= 90);
    const elevatedRisk = transactions.filter(
      (tx) => getRisk(tx) >= 70 && getRisk(tx) < 90
    );
    const lowerRisk = transactions.filter((tx) => getRisk(tx) < 70);

    const fraudRate = totalTransactions
      ? ((suspicious.length / totalTransactions) * 100).toFixed(1)
      : "0.0";

    const recentAlerts = [...suspicious]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 6);

    const merchantRisks = Object.values(
      transactions.reduce((acc, tx) => {
        const name = tx.merchant || "Unknown merchant";
        if (!acc[name]) acc[name] = { name, total: 0, alerts: 0, blocked: 0 };
        acc[name].total += 1;
        if (tx.decision === "REVIEW" || tx.decision === "BLOCK") {
          acc[name].alerts += 1;
        }
        if (tx.decision === "BLOCK") acc[name].blocked += 1;
        return acc;
      }, {})
    )
      .filter((item) => item.alerts > 0)
      .sort((a, b) => b.alerts - a.alerts)
      .slice(0, 5);

    const analystStats = [
      {
        title: "Transactions Analyzed",
        value: totalTransactions.toLocaleString("en-IN"),
        icon: Activity,
        description: "Records from the transaction database",
      },
      {
        title: "Fraud / Review Alerts",
        value: suspicious.length.toLocaleString("en-IN"),
        icon: AlertTriangle,
        description: `${fraudRate}% of analyzed transactions`,
      },
      {
        title: "Blocked Transactions",
        value: blockedCount.toLocaleString("en-IN"),
        icon: ShieldCheck,
        description: "XGBoost block decisions",
      },
      {
        title: "High-Risk Transactions",
        value: highRisk.length.toLocaleString("en-IN"),
        icon: ChartNoAxesCombined,
        description: "Risk score of 90% or above",
      },
    ];

    const riskBar = (label, count, color) => (
      <div style={{ marginBottom: 18 }} key={label}>
        <div style={{
          display: "flex", justifyContent: "space-between",
          marginBottom: 8, fontSize: 13, fontWeight: 600
        }}>
          <span>{label}</span>
          <span>{count.toLocaleString("en-IN")}</span>
        </div>
        <div style={{
          height: 10, borderRadius: 20, background: "#edf1f7",
          overflow: "hidden"
        }}>
          <div style={{
            height: "100%", width: `${totalTransactions ? (count / totalTransactions) * 100 : 0}%`,
            minWidth: count ? 4 : 0, background: color, borderRadius: 20
          }} />
        </div>
      </div>
    );

    return (
      <div className="page-content">
        <div className="welcome">
          <div>
            <p className="eyebrow">DT-UPI / FRAUD INTELLIGENCE</p>
            <h1>Fraud Intelligence Centre</h1>
            <p className="subtitle">
              Monitor suspicious UPI activity, investigate risk patterns
              and review AI-generated fraud signals.
            </p>
          </div>
          <span className="system-status">
            ● {error ? "CONNECTION ERROR" : "LIVE DATABASE"}
          </span>
        </div>

        {error && (
          <div className="panel" style={{ color: "#b42335" }}>
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="stats-grid">
          {analystStats.map((item) => {
            const Icon = item.icon;
            return (
              <div className="stat-card" key={item.title}>
                <div className="stat-top">
                  <span>{item.title}</span>
                  <Icon size={21} />
                </div>
                <h2>{loading ? "..." : item.value}</h2>
                <span className="stat-change">
                  <ArrowUpRight size={14} />
                  {item.description}
                </span>
              </div>
            );
          })}
        </div>

        {renderChart()}

        <div className="section-grid">
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>Risk Distribution</h3>
                <p className="subtitle">Based on saved model risk scores</p>
              </div>
              <ShieldCheck size={23} />
            </div>
            {riskBar("High risk · 90%+", highRisk.length, "#dc454f")}
            {riskBar("Elevated · 70–89%", elevatedRisk.length, "#e9a23b")}
            {riskBar("Lower risk · Below 70%", lowerRisk.length, "#269b70")}
            <p className="subtitle">
              Risk categories are calculated from transaction risk scores.
            </p>
          </div>

          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>AI Detection Intelligence</h3>
                <p className="subtitle">Current prediction pipeline</p>
              </div>
              <BrainCircuit size={25} />
            </div>
            <div className="intelligence-score">
              <div>
                <span>Prediction model</span>
                <h2>XGBoost</h2>
              </div>
              <BrainCircuit size={38} />
            </div>
            <div className="intelligence-row">
              <span>Explainability</span>
              <strong>SHAP</strong>
            </div>
            <div className="intelligence-row">
              <span>Review threshold</span>
              <strong>90%</strong>
            </div>
            <div className="intelligence-row">
              <span>Block threshold</span>
              <strong>95%</strong>
            </div>
            <div className="intelligence-row">
              <span>Fraud / review rate</span>
              <strong>{fraudRate}%</strong>
            </div>
          </div>
        </div>

        <div className="section-grid">
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>Live Fraud Alert Feed</h3>
                <p className="subtitle">Latest REVIEW and BLOCK decisions</p>
              </div>
              <AlertTriangle size={23} />
            </div>

            {recentAlerts.length ? recentAlerts.map((tx, index) => (
              <div className="intelligence-row" key={tx.transaction_id || index}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 13 }}>
                    {tx.transaction_id || "Transaction"}
                  </strong>
                  <span className="subtitle">
                    {tx.merchant || "Unknown merchant"} · ₹{Number(tx.amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <strong style={{
                    color: tx.decision === "BLOCK" ? "#c93645" : "#b7791f"
                  }}>
                    {tx.decision}
                  </strong>
                  <div style={{ fontSize: 12, color: "#667085" }}>
                    {getRisk(tx).toFixed(1)}% risk
                  </div>
                </div>
              </div>
            )) : (
              <div className="network-placeholder">
                <ShieldCheck size={35} />
                <p>No suspicious transactions in the available records.</p>
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>Merchant Risk Overview</h3>
                <p className="subtitle">Merchants with the most review / block alerts</p>
              </div>
              <Network size={23} />
            </div>

            {merchantRisks.length ? merchantRisks.map((merchant) => (
              <div className="intelligence-row" key={merchant.name}>
                <div>
                  <strong style={{ display: "block", fontSize: 13 }}>
                    {merchant.name}
                  </strong>
                  <span className="subtitle">
                    {merchant.total} transactions · {merchant.blocked} blocked
                  </span>
                </div>
                <strong>{merchant.alerts} alerts</strong>
              </div>
            )) : (
              <div className="network-placeholder">
                <Network size={35} />
                <p>No merchant risk alerts available yet.</p>
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>Investigation Operations</h3>
              <p className="subtitle">
                Transaction decisions available for analyst review
              </p>
            </div>
            <Search size={23} />
          </div>
          <div className="stats-grid">
            <div>
              <span className="subtitle">Total review alerts</span>
              <h2>{reviewCount.toLocaleString("en-IN")}</h2>
            </div>
            <div>
              <span className="subtitle">Blocked decisions</span>
              <h2>{blockedCount.toLocaleString("en-IN")}</h2>
            </div>
            <div>
              <span className="subtitle">Unique merchants</span>
              <h2>{uniqueMerchants.toLocaleString("en-IN")}</h2>
            </div>
          </div>
          <p className="subtitle">
            Open Investigations to review case evidence and investigation status.
          </p>
        </div>
      </div>
    );
  }

  // NORMAL USER DASHBOARD
  return (
    <div className="page-content">
      <div className="welcome">
        <div>
          <p className="eyebrow">PERSONAL WORKSPACE</p>
          <h1>Welcome, {currentUser?.full_name || "User"}</h1>
          <p className="subtitle">
            Your personal Digital Twin UPI workspace.
          </p>
        </div>

        <span className="system-status">
          ● USER ACCOUNT
        </span>
      </div>

      <div className="section-grid">
        <div className="panel">
          <div className="intelligence-score">
            <div>
              <span>Account profile</span>
              <h2>{currentUser?.full_name}</h2>
            </div>
            <UserCircle size={42} />
          </div>

          <div className="intelligence-row">
            <span>Email</span>
            <span>{currentUser?.email}</span>
          </div>

          <div className="intelligence-row">
            <span>Account role</span>
            <span>User</span>
          </div>

          <div className="intelligence-row">
            <span>Workspace access</span>
            <span className="healthy">Active</span>
          </div>
        </div>

        <div className="panel">
          <h3>Personal Workspace</h3>
          <p className="subtitle">
            Your account is signed in successfully.
          </p>

          <div className="network-placeholder">
            <UserCircle size={55} />
            <p>Welcome to DT-UPI</p>
            <span>
              This workspace is separate from administrator and
              fraud analyst operations.
            </span>
          </div>
        </div>
      </div>

      <div className="panel">
        <h3>Account Information</h3>
        <p className="subtitle">
          Your current login identity
        </p>

        <div className="intelligence-row">
          <span>Full name</span>
          <span>{currentUser?.full_name}</span>
        </div>

        <div className="intelligence-row">
          <span>Email address</span>
          <span>{currentUser?.email}</span>
        </div>

        <div className="intelligence-row">
          <span>Access level</span>
          <span>User</span>
        </div>
      </div>
    </div>
  );
}
