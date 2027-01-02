import { API_BASE as API } from "../config/api.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, BrainCircuit,
  CheckCircle2, Clock3, RefreshCw, Send, ShieldAlert,
  ShieldCheck, Wallet, Network, ReceiptText, Sparkles,
  ChartNoAxesCombined, ChevronRight, AlertTriangle,
  CreditCard, Landmark
} from "lucide-react";
import "./SimulationDashboard.css";



const money = value => "₹" + Number(value || 0).toLocaleString("en-IN", {
  maximumFractionDigits: 2
});

const dateLabel = value => {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString("en-IN", {
        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
      });
};

export default function SimulationDashboard({ user, onNavigate }) {
  const [transactions, setTransactions] = useState([]);
  const [twin, setTwin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [demoAccount, setDemoAccount] = useState(null);
  const [demoAccountLoading, setDemoAccountLoading] = useState(true);
  const [demoAccountError, setDemoAccountError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [transactionResponse, twinResponse] = await Promise.all([
        fetch(`${API}/my/transactions`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        }),
        fetch(`${API}/my/digital-twin`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        })
      ]);

      if (!transactionResponse.ok) {
        throw new Error(
          transactionResponse.status === 401 || transactionResponse.status === 403
            ? "Your session has expired. Please sign in again."
            : "Unable to load your transaction history."
        );
      }

      const transactionData = await transactionResponse.json();
      setTransactions(Array.isArray(transactionData.transactions)
        ? transactionData.transactions : []);

      if (twinResponse.ok) {
        setTwin(await twinResponse.json());
      } else {
        setTwin(null);
      }

      // Demo account is loaded independently so its failure
      // cannot interrupt the existing dashboard data.
      try {
        const accountResponse = await fetch(`${API}/my/demo-account`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        });

        if (!accountResponse.ok) {
          throw new Error(
            accountResponse.status === 401 || accountResponse.status === 403
              ? "Please sign in again to view your demo account."
              : "Unable to load demo account details."
          );
        }

        const accountData = await accountResponse.json();
        setDemoAccount(accountData.account || null);
        setDemoAccountError("");
      } catch (accountError) {
        setDemoAccount(null);
        setDemoAccountError(accountError.message || "Demo account unavailable.");
      } finally {
        setDemoAccountLoading(false);
      }
    } catch (err) {
      setError(err.message || "Unable to connect to DT-UPI.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = useMemo(() => {
    const total = transactions.length;
    const totalAmount = transactions.reduce(
      (sum, item) => sum + Number(item.amount || 0), 0
    );
    const approved = transactions.filter(
      item => String(item.decision).toUpperCase() === "APPROVE"
    ).length;
    const review = transactions.filter(
      item => String(item.decision).toUpperCase() === "REVIEW"
    ).length;
    const blocked = transactions.filter(
      item => String(item.decision).toUpperCase() === "BLOCK"
    ).length;
    const risks = transactions.map(item => Number(item.risk_percentage || 0));
    const averageRisk = total
      ? risks.reduce((sum, value) => sum + value, 0) / total
      : 0;

    return { total, totalAmount, approved, review, blocked, averageRisk };
  }, [transactions]);

  const recent = useMemo(() => [...transactions]
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, 6), [transactions]);

  const weekly = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));
      const key = day.toLocaleDateString("en-CA");
      const count = transactions.filter(item => {
        if (!item.timestamp) return false;
        return new Date(item.timestamp).toLocaleDateString("en-CA") === key;
      }).length;
      return {
        label: day.toLocaleDateString("en-IN", { weekday: "short" }),
        count
      };
    });
  }, [transactions]);

  const maxWeekly = Math.max(1, ...weekly.map(day => day.count));
  const behaviour = twin?.behaviour_analysis;
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || "there";

  const go = page => onNavigate?.(page);

  return (
    <main className="simdash">
      <header className="simdash-header">
        <div>
          <span className="simdash-eyebrow"><Sparkles size={13} /> DT-UPI · PERSONAL SIMULATION WORKSPACE</span>
          <h1>Good to see you, {firstName}.</h1>
          <p>Monitor your simulated UPI activity, AI risk decisions and Digital Twin insights.</p>
        </div>
        <div className="simdash-header-actions">
          <span className="simdash-live"><i /> Simulation workspace</span>
          <button className="simdash-refresh" onClick={loadDashboard} disabled={loading}>
            <RefreshCw size={15} className={loading ? "simdash-spin" : ""} />
            {loading ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </header>

      {error && (
        <div className="simdash-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={loadDashboard}>Retry</button>
        </div>
      )}

      <section className="simdash-hero">
        <div className="simdash-hero-copy">
          <span>UPI SIMULATION & RISK INTELLIGENCE</span>
          <h2>Understand your UPI activity.<br />Explore your Digital Twin.</h2>
          <p>Run simulated UPI transactions, review XGBoost risk predictions and explore behavioural insights from your personal Digital Twin.</p>
          <button onClick={() => go("UPI Transaction Simulator")}>
            <Send size={16} /> Simulate a transaction <ChevronRight size={16} />
          </button>
        </div>
        <div className="simdash-hero-art" aria-hidden="true">
          <div className="simdash-orbit orbit-one" />
          <div className="simdash-orbit orbit-two" />
          <div className="simdash-hero-icon"><Wallet size={48} /></div>
          <div className="simdash-float float-one"><ShieldCheck size={17} /> Safe research simulation</div>
          <div className="simdash-float float-two"><BrainCircuit size={17} /> AI risk analysis</div>
        </div>
      </section>

      <section className="simdash-card simdash-demo-account">
        <div className="simdash-card-heading">
          <div>
            <h3>My Demo Account</h3>
            <p>Your personal DT-UPI simulated banking account</p>
          </div>
          <div className="simdash-card-icon"><CreditCard size={19} /></div>
        </div>

        {demoAccountLoading ? (
          <p className="simdash-demo-message">Loading your demo account...</p>
        ) : demoAccount ? (
          <>
            <div className="simdash-demo-bank">
              <Landmark size={19} />
              <strong>{demoAccount.bank_name}</strong>
              <span>ACTIVE DEMO ACCOUNT</span>
            </div>
            <div className="simdash-demo-details">
              <div>
                <span>ACCOUNT HOLDER</span>
                <strong>{demoAccount.user_name}</strong>
              </div>
              <div>
                <span>DEMO ACCOUNT ID</span>
                <strong>{demoAccount.account_id}</strong>
              </div>
              <div>
                <span>DEMO UPI ID</span>
                <strong>{demoAccount.upi_id}</strong>
              </div>
              <div>
                <span>SIMULATED BALANCE</span>
                <strong className="simdash-demo-balance">
                  {money(demoAccount.simulated_balance)}
                </strong>
              </div>
            </div>
            <p className="simdash-demo-note">
              Fictional account for DT-UPI research simulations. No real money is held or transferred.
            </p>
          </>
        ) : (
          <div className="simdash-demo-empty">
            <div>
              <strong>{demoAccountError || "Your personal demo account is not set up yet."}</strong>
              <p>Create your fictional account to associate your simulations with your own DT-UPI account.</p>
            </div>
            <button onClick={() => go("Account Settings")}>
              <CreditCard size={15} /> Set up Demo Account <ChevronRight size={15} />
            </button>
          </div>
        )}
      </section>

      <div className="simdash-section-heading">
        <div><h2>Your simulation overview</h2><p>A summary of your saved DT-UPI simulation activity.</p></div>
        <span className="simdash-data-label">YOUR ACTIVITY</span>
      </div>

      <section className="simdash-stats">
        <article className="simdash-stat">
          <div className="simdash-stat-top"><span>Total transactions</span><div className="stat-icon blue"><ReceiptText size={19} /></div></div>
          <strong>{loading ? "—" : stats.total.toLocaleString("en-IN")}</strong>
          <small>Recorded simulations</small>
        </article>
        <article className="simdash-stat">
          <div className="simdash-stat-top"><span>Total simulated value</span><div className="stat-icon purple"><Wallet size={19} /></div></div>
          <strong>{loading ? "—" : money(stats.totalAmount)}</strong>
          <small>Not real money transferred</small>
        </article>
        <article className="simdash-stat">
          <div className="simdash-stat-top"><span>Average AI risk</span><div className="stat-icon orange"><Activity size={19} /></div></div>
          <strong>{loading || !stats.total ? "—" : `${stats.averageRisk.toFixed(2)}%`}</strong>
          <small>Model prediction average</small>
        </article>
        <article className="simdash-stat">
          <div className="simdash-stat-top"><span>Approved</span><div className="stat-icon green"><CheckCircle2 size={19} /></div></div>
          <strong>{loading ? "—" : stats.approved.toLocaleString("en-IN")}</strong>
          <small>{stats.review} review · {stats.blocked} blocked</small>
        </article>
      </section>

      <section className="simdash-main-grid">
        <article className="simdash-card simdash-activity-card">
          <div className="simdash-card-heading">
            <div><h3>Transaction activity</h3><p>Your recorded activity over the last seven days</p></div>
            <div className="simdash-card-icon"><ChartNoAxesCombined size={19} /></div>
          </div>
          <div className="simdash-chart">
            {weekly.map((day, index) => (
              <div className="simdash-chart-column" key={`${day.label}-${index}`}>
                <span className="simdash-chart-value">{day.count || ""}</span>
                <div className="simdash-chart-track">
                  <div className="simdash-chart-bar" style={{ height: `${day.count ? Math.max(9, day.count / maxWeekly * 100) : 3}%` }} />
                </div>
                <span className="simdash-chart-label">{day.label}</span>
              </div>
            ))}
          </div>
          <div className="simdash-chart-foot"><span><i /> Transactions per day</span><span>Last 7 days</span></div>
        </article>

        <article className="simdash-card">
          <div className="simdash-card-heading">
            <div><h3>AI transaction decisions</h3><p>XGBoost prediction outcomes from your simulations</p></div>
            <div className="simdash-card-icon"><BrainCircuit size={19} /></div>
          </div>
          <div className="simdash-decision-total"><strong>{loading ? "—" : stats.total}</strong><span>Total analysed</span></div>
          {[
            { label: "Approved", value: stats.approved, color: "#2eaa70" },
            { label: "Review", value: stats.review, color: "#e6a23c" },
            { label: "Blocked", value: stats.blocked, color: "#e05b61" }
          ].map(item => (
            <div className="simdash-decision-row" key={item.label}>
              <div><span><i style={{ background: item.color }} />{item.label}</span><strong>{loading ? "—" : item.value}</strong></div>
              <div className="simdash-progress"><span style={{ width: `${stats.total ? item.value / stats.total * 100 : 0}%`, background: item.color }} /></div>
            </div>
          ))}
          <p className="simdash-disclaimer">AI decisions are model predictions for simulated transactions, not guarantees of payment safety.</p>
        </article>
      </section>

      <section className="simdash-bottom-grid">
        <article className="simdash-card">
          <div className="simdash-card-heading">
            <div><h3>My Digital Twin</h3><p>Behavioural insights from your transaction history</p></div>
            <div className="simdash-card-icon"><Network size={19} /></div>
          </div>
          {behaviour ? (
            <>
              <div className="simdash-behaviour-score">
                <div><strong>{behaviour.behaviour_score ?? "—"}</strong><span>/ 100</span></div>
                <span className={`simdash-risk-pill risk-${String(behaviour.risk_level || "low").toLowerCase()}`}>{behaviour.risk_level || "Not rated"} behavioural risk</span>
              </div>
              <div className="simdash-progress behaviour-progress">
                <span style={{ width: `${Math.min(100, Math.max(0, Number(behaviour.behaviour_score || 0)))}%` }} />
              </div>
              <p className="simdash-behaviour-message">{behaviour.message || "Your behavioural analysis is available."}</p>
              <small className="simdash-muted">Based on {behaviour.history_count ?? 0} previous transactions.</small>
            </>
          ) : (
            <div className="simdash-empty-insight">
              <BrainCircuit size={28} />
              <strong>Building your behaviour profile</strong>
              <p>More recorded transactions may be needed before personal behavioural analysis is available.</p>
            </div>
          )}
          <button className="simdash-text-link" onClick={() => go("My Digital Twin")}>Explore my Digital Twin <ChevronRight size={15} /></button>
        </article>

        <article className="simdash-card simdash-recent-card">
          <div className="simdash-card-heading">
            <div><h3>Recent transactions</h3><p>Your latest simulated payment activity</p></div>
            <button className="simdash-view-all" onClick={() => go("My Transactions")}>View all <ChevronRight size={14} /></button>
          </div>
          {recent.length ? (
            <div className="simdash-recent-list">
              {recent.map((item, index) => {
                const decision = String(item.decision || "UNKNOWN").toUpperCase();
                return (
                  <div className="simdash-recent-item" key={item.transaction_id || index}>
                    <div className="simdash-merchant-icon"><Wallet size={17} /></div>
                    <div className="simdash-transaction-info">
                      <strong>{item.merchant || "Unknown merchant"}</strong>
                      <span>{dateLabel(item.timestamp)} · {item.type || "Transaction"}</span>
                    </div>
                    <div className="simdash-transaction-end">
                      <strong>{money(item.amount)}</strong>
                      <span className={`simdash-decision-badge decision-${decision.toLowerCase()}`}>{decision}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="simdash-empty-transactions">
              <ReceiptText size={28} />
              <strong>No transactions yet</strong>
              <p>Your simulated transactions will appear here.</p>
              <button onClick={() => go("UPI Transaction Simulator")}>Start a simulation <ChevronRight size={14} /></button>
            </div>
          )}
        </article>
      </section>

      <section className="simdash-quick-actions">
        <button onClick={() => go("UPI Transaction Simulator")}><span className="quick-blue"><Send size={19} /></span><div><strong>Simulate transaction</strong><small>Run a new payment simulation</small></div><ChevronRight size={17} /></button>
        <button onClick={() => go("My AI Risk Insights")}><span className="quick-purple"><BrainCircuit size={19} /></span><div><strong>AI risk insights</strong><small>Understand prediction explanations</small></div><ChevronRight size={17} /></button>
        <button onClick={() => go("Transaction Analytics")}><span className="quick-green"><ChartNoAxesCombined size={19} /></span><div><strong>Transaction analytics</strong><small>Explore your activity patterns</small></div><ChevronRight size={17} /></button>
      </section>

      <footer className="simdash-footer">DT-UPI · AI-Powered UPI Digital Twin · Research Simulation</footer>
    </main>
  );
}
