import { API_BASE as API_URL } from "../config/api.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, CheckCircle2, Clock3,
  RefreshCw, ShieldAlert, TrendingUp
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell
} from "recharts";
import "./CaseAnalytics.css";


const COLORS = ["#2563eb", "#e59a24", "#16a36a", "#dc5353"];

function Metric({ title, value, icon: Icon, tone, detail }) {
  return (
    <article className="ca-metric">
      <div className={`ca-metric-icon ${tone}`}><Icon size={20} /></div>
      <div>
        <p>{title}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

export default function CaseAnalytics() {
  const [cases, setCases] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [caseResponse, transactionResponse] = await Promise.all([
        fetch(`${API_URL}/investigations`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        }),
        fetch(`${API_URL}/transactions`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        })
      ]);

      if (!caseResponse.ok || !transactionResponse.ok) {
        throw new Error("Unable to load analytics. Please check your analyst login and backend.");
      }

      const [caseData, transactionData] = await Promise.all([
        caseResponse.json(),
        transactionResponse.json()
      ]);

      if (!Array.isArray(caseData) || !Array.isArray(transactionData)) {
        throw new Error("The analytics API returned an unexpected response.");
      }

      setCases(caseData);
      setTransactions(transactionData);
    } catch (err) {
      setError(err.message || "Backend connection failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const stats = useMemo(() => ({
    open: cases.filter(c => c.status === "OPEN").length,
    review: cases.filter(c => c.status === "UNDER REVIEW").length,
    closed: cases.filter(c => c.status === "CLOSED").length,
    high: cases.filter(c => c.severity === "HIGH").length,
    medium: cases.filter(c => c.severity === "MEDIUM").length,
    blocked: transactions.filter(t => t.decision === "BLOCK").length,
    reviewed: transactions.filter(t => t.decision === "REVIEW").length,
    approved: transactions.filter(t => t.decision === "APPROVE").length
  }), [cases, transactions]);

  const statusData = [
    { name: "Open", cases: stats.open },
    { name: "Under Review", cases: stats.review },
    { name: "Closed", cases: stats.closed }
  ];

  const severityData = [
    { name: "High", value: stats.high },
    { name: "Medium", value: stats.medium }
  ].filter(item => item.value > 0);

  const decisionData = [
    { name: "Approve", value: stats.approved },
    { name: "Review", value: stats.reviewed },
    { name: "Block", value: stats.blocked }
  ].filter(item => item.value > 0);

  return (
    <main className="case-analytics-page">
      <header className="ca-header">
        <div>
          <span className="ca-eyebrow">ANALYST WORKSPACE</span>
          <h1>Case Analytics</h1>
          <p>Investigation performance and transaction risk overview.</p>
        </div>
        <button className="ca-refresh" onClick={loadAnalytics} disabled={loading}>
          <RefreshCw size={16} className={loading ? "ca-spin" : ""} />
          Refresh
        </button>
      </header>

      {error && <div className="ca-error"><AlertTriangle size={18} />{error}</div>}

      {loading ? (
        <div className="ca-loading">Loading live analytics from backend...</div>
      ) : !error && (
        <>
          <section className="ca-metrics">
            <Metric title="Total Cases" value={cases.length} icon={ShieldAlert} tone="blue" detail="Recorded investigations" />
            <Metric title="Open Cases" value={stats.open} icon={Clock3} tone="orange" detail="Awaiting investigation" />
            <Metric title="Under Review" value={stats.review} icon={Activity} tone="purple" detail="Currently being reviewed" />
            <Metric title="Closed Cases" value={stats.closed} icon={CheckCircle2} tone="green" detail="Completed investigations" />
          </section>

          <section className="ca-metrics ca-secondary-metrics">
            <Metric title="High Severity" value={stats.high} icon={AlertTriangle} tone="red" detail="Blocked-transaction cases" />
            <Metric title="Medium Severity" value={stats.medium} icon={TrendingUp} tone="orange" detail="Review-transaction cases" />
            <Metric title="Transactions" value={transactions.length} icon={Activity} tone="blue" detail="All analyst-visible records" />
            <Metric title="Flagged Transactions" value={stats.blocked + stats.reviewed} icon={ShieldAlert} tone="purple" detail="Review and block decisions" />
          </section>

          <section className="ca-chart-grid">
            <article className="ca-panel">
              <h2>Investigation Status</h2>
              <p>Current distribution of recorded cases</p>
              <div className="ca-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="cases" fill="#3978e8" radius={[7,7,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="ca-panel">
              <h2>Case Severity</h2>
              <p>High and medium severity cases</p>
              {severityData.length ? (
                <div className="ca-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={severityData} dataKey="value" nameKey="name" outerRadius={95} label>
                        {severityData.map((entry, index) => (
                          <Cell key={entry.name} fill={COLORS[index + 1]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="ca-empty">No investigation cases recorded.</div>}
            </article>

            <article className="ca-panel ca-decision-panel">
              <h2>Transaction Decisions</h2>
              <p>Distribution from analyst-visible transactions</p>
              {decisionData.length ? (
                <div className="ca-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={decisionData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} label>
                        {decisionData.map((entry, index) => (
                          <Cell key={entry.name} fill={COLORS[index]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="ca-empty">No transactions recorded.</div>}
            </article>
          </section>

          <p className="ca-footnote">
            Analytics are calculated from the current backend transaction and investigation records.
          </p>
        </>
      )}
    </main>
  );
}
