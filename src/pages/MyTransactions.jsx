import { API_BASE as API_BASE } from "../config/api.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw, Search, Activity, CheckCircle2, Clock,
  ShieldAlert, ArrowUpRight, ArrowDownLeft, Wallet,
  Filter, ReceiptText, X, Copy, CalendarDays,
  Fingerprint, Cpu, CircleDollarSign, ChevronRight,
  ShieldCheck, Info, ExternalLink
} from "lucide-react";
import "./MyTransactions.css";



export default function MyTransactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/my/transactions`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error("Your session has expired. Please log in again.");
        }
        throw new Error(`Unable to load transactions (${response.status}).`);
      }

      const data = await response.json();
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    if (!selected) return;
    const handleKey = event => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected]);

  const decisionOf = tx => String(tx.decision || "UNKNOWN").toUpperCase();

  const counts = useMemo(() => ({
    total: transactions.length,
    approved: transactions.filter(tx => decisionOf(tx) === "APPROVE").length,
    review: transactions.filter(tx => decisionOf(tx) === "REVIEW").length,
    blocked: transactions.filter(tx => decisionOf(tx) === "BLOCK").length
  }), [transactions]);

  const filtered = useMemo(() => transactions.filter(tx => {
    const decision = decisionOf(tx);
    const matchesFilter =
      filter === "All" ||
      (filter === "Approved" && decision === "APPROVE") ||
      (filter === "Review" && decision === "REVIEW") ||
      (filter === "Blocked" && decision === "BLOCK");

    const text = [
      tx.transaction_id, tx.merchant, tx.transaction_type, tx.decision
    ].join(" ").toLowerCase();

    return matchesFilter && text.includes(search.trim().toLowerCase());
  }), [transactions, filter, search]);

  const money = value => `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;

  const formatDate = value => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) :
      date.toLocaleString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit"
      });
  };

  const decisionClass = decision => {
    if (decision === "APPROVE") return "approved";
    if (decision === "BLOCK") return "blocked";
    if (decision === "REVIEW") return "review";
    return "unknown";
  };

  const copyId = async () => {
    const id = selected?.transaction_id || selected?.id;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(String(id));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const explanation = selected?.explanation;
  const explanationEntries = explanation && typeof explanation === "object"
    ? Object.entries(explanation)
    : [];

  const topFeatures = Array.isArray(explanation?.top_features)
    ? explanation.top_features
    : [];

  const allContributions = Array.isArray(explanation?.all_contributions)
    ? explanation.all_contributions
    : Array.isArray(explanation?.contributions)
      ? explanation.contributions
      : topFeatures;

  const explanationSummary = Array.isArray(explanation?.summary)
    ? explanation.summary
    : [];

  const behaviour = explanation?.behaviour_analysis ||
    selected?.behaviour_analysis || null;

  const featureWidth = (feature, list) => {
    const maximum = Math.max(
      ...list.map(item => Math.abs(Number(item.shap_value) || 0)),
      0.000001
    );
    return Math.max(3, Math.min(
      100,
      Math.abs(Number(feature.shap_value) || 0) / maximum * 100
    ));
  };

  const featureValue = value => {
    if (value === null || value === undefined) return "Not available";
    if (typeof value === "number") return value.toLocaleString("en-IN");
    return String(value);
  };

  return (
    <div className="mytx-page">
      <div className="mytx-heading">
        <div>
          <div className="mytx-eyebrow">
            <span className="mytx-live-dot" /> PERSONAL PAYMENT INTELLIGENCE
          </div>
          <h1>My Transactions</h1>
          <p>Explore your payment history and understand the AI decisions behind each transaction.</p>
        </div>

        <button className="mytx-refresh" onClick={loadTransactions} disabled={loading}>
          <RefreshCw size={16} className={loading ? "mytx-spinning" : ""} />
          {loading ? "Refreshing" : "Refresh data"}
        </button>
      </div>

      <div className="mytx-stats">
        <div className="mytx-stat mytx-stat-blue">
          <div className="mytx-stat-top"><span>Total transactions</span><Activity size={19} /></div>
          <strong>{counts.total}</strong>
          <small>Your recorded payment activity</small>
        </div>
        <div className="mytx-stat mytx-stat-green">
          <div className="mytx-stat-top"><span>Approved</span><CheckCircle2 size={19} /></div>
          <strong>{counts.approved}</strong>
          <small>Payments approved by AI</small>
        </div>
        <div className="mytx-stat mytx-stat-amber">
          <div className="mytx-stat-top"><span>Under review</span><Clock size={19} /></div>
          <strong>{counts.review}</strong>
          <small>Transactions requiring attention</small>
        </div>
        <div className="mytx-stat mytx-stat-red">
          <div className="mytx-stat-top"><span>Blocked</span><ShieldAlert size={19} /></div>
          <strong>{counts.blocked}</strong>
          <small>Transactions blocked by AI</small>
        </div>
      </div>

      <section className="mytx-panel">
        <div className="mytx-panel-heading">
          <div>
            <div className="mytx-panel-title"><ReceiptText size={19} /> Transaction history</div>
            <p>Select any transaction to inspect its details and AI assessment.</p>
          </div>
          <span className="mytx-record-count">{filtered.length} RECORDS</span>
        </div>

        <div className="mytx-toolbar">
          <div className="mytx-search">
            <Search size={18} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search transaction, merchant or type..."
            />
          </div>
          <div className="mytx-filter">
            <Filter size={16} />
            <select value={filter} onChange={e => setFilter(e.target.value)}>
              <option>All</option>
              <option>Approved</option>
              <option>Review</option>
              <option>Blocked</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="mytx-error">
            <ShieldAlert size={18} />
            <span>{error}</span>
            <button onClick={loadTransactions}>Try again</button>
          </div>
        )}

        {loading ? (
          <div className="mytx-empty">
            <RefreshCw className="mytx-spinning" size={28} />
            <h3>Loading transactions</h3>
            <p>Connecting to your secure transaction history...</p>
          </div>
        ) : !error && filtered.length === 0 ? (
          <div className="mytx-empty">
            <Wallet size={34} />
            <h3>{transactions.length ? "No matching transactions" : "No transactions yet"}</h3>
            <p>
              {transactions.length
                ? "Try another search term or filter."
                : "Run a transaction in the UPI simulator to see your records here."}
            </p>
          </div>
        ) : !error ? (
          <div className="mytx-table-wrap">
            <table className="mytx-table">
              <thead>
                <tr>
                  <th>TRANSACTION</th>
                  <th>TYPE</th>
                  <th>AMOUNT</th>
                  <th>AI RISK</th>
                  <th>DECISION</th>
                  <th>DATE & TIME</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx, index) => {
                  const decision = decisionOf(tx);
                  const incoming = ["CASH_IN", "PAYMENT"].includes(
                    String(tx.transaction_type || "").toUpperCase()
                  );

                  return (
                    <tr
                      key={tx.id || tx.transaction_id || index}
                      className="mytx-clickable-row"
                      onClick={() => { setSelected(tx); setCopied(false); }}
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(tx);
                        }
                      }}
                      aria-label={`Open transaction ${tx.transaction_id || ""}`}
                    >
                      <td>
                        <div className="mytx-transaction">
                          <span className="mytx-transaction-icon">
                            {incoming ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                          </span>
                          <div>
                            <strong>{tx.merchant || "UPI Payment"}</strong>
                            <small>{tx.transaction_id || "Transaction ID unavailable"}</small>
                          </div>
                        </div>
                      </td>
                      <td><span className="mytx-type">{String(tx.transaction_type || "—").replaceAll("_", " ")}</span></td>
                      <td className="mytx-amount">{money(tx.amount)}</td>
                      <td>
                        <span className={`mytx-risk ${
                          Number(tx.risk_percentage || 0) >= 70 ? "high" :
                          Number(tx.risk_percentage || 0) >= 30 ? "medium" : "low"
                        }`}>
                          {Number(tx.risk_percentage || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td>
                        <span className={`mytx-decision ${decisionClass(decision)}`}>
                          <span />{decision}
                        </span>
                      </td>
                      <td className="mytx-date">{formatDate(tx.timestamp)}</td>
                      <td><ChevronRight className="mytx-row-arrow" size={17} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="mytx-footer">
          <span>Showing {filtered.length} of {transactions.length} personal transactions</span>
          <span><span className="mytx-live-dot" /> Connected to DT-UPI API</span>
        </div>
      </section>

      <div className="mytx-security-note">
        <ShieldAlert size={17} />
        <span>Your transaction history is scoped to your signed-in account.</span>
      </div>

      {selected && (
        <div className="mytx-modal-backdrop" onMouseDown={e => {
          if (e.target === e.currentTarget) setSelected(null);
        }}>
          <aside className="mytx-detail-drawer" role="dialog" aria-modal="true" aria-label="Transaction details">
            <div className="mytx-drawer-header">
              <div>
                <span className="mytx-drawer-eyebrow">PAYMENT INTELLIGENCE / RECORD</span>
                <h2>Transaction details</h2>
                <p>Inspect the recorded payment and its AI assessment.</p>
              </div>
              <button className="mytx-close" onClick={() => setSelected(null)} aria-label="Close details"><X size={20} /></button>
            </div>

            <div className={`mytx-detail-banner ${decisionClass(decisionOf(selected))}`}>
              <div className="mytx-detail-banner-icon">
                {decisionOf(selected) === "BLOCK" ? <ShieldAlert size={25} /> :
                  decisionOf(selected) === "REVIEW" ? <Clock size={25} /> :
                  <ShieldCheck size={25} />}
              </div>
              <div>
                <small>AI TRANSACTION DECISION</small>
                <strong>{decisionOf(selected)}</strong>
                <span>
                  {decisionOf(selected) === "APPROVE" ? "The AI model approved this transaction." :
                    decisionOf(selected) === "BLOCK" ? "The AI model returned a block decision." :
                    decisionOf(selected) === "REVIEW" ? "This transaction was flagged for review." :
                    "Decision information is unavailable."}
                </span>
              </div>
            </div>

            <div className="mytx-detail-amount">
              <span>TRANSACTION AMOUNT</span>
              <strong>{money(selected.amount)}</strong>
              <small>{String(selected.transaction_type || "UPI TRANSACTION").replaceAll("_", " ")}</small>
            </div>

            <div className="mytx-detail-section">
              <h3><ReceiptText size={17} /> Transaction information</h3>
              <div className="mytx-detail-list">
                <div><span>Merchant</span><strong>{selected.merchant || "—"}</strong></div>
                <div>
                  <span>Transaction ID</span>
                  <strong className="mytx-copy-value">
                    {selected.transaction_id || selected.id || "Unavailable"}
                    {(selected.transaction_id || selected.id) && (
                      <button onClick={copyId} title="Copy transaction ID"><Copy size={14} />{copied ? "Copied" : ""}</button>
                    )}
                  </strong>
                </div>
                <div><span>Transaction type</span><strong>{String(selected.transaction_type || "—").replaceAll("_", " ")}</strong></div>
                <div><span>Date and time</span><strong>{formatDate(selected.timestamp)}</strong></div>
              </div>
            </div>

            <div className="mytx-detail-section">
              <h3><Activity size={17} /> AI risk assessment</h3>
              <div className="mytx-risk-detail">
                <div>
                  <span>Predicted risk score</span>
                  <strong className={
                    Number(selected.risk_percentage || 0) >= 70 ? "high" :
                    Number(selected.risk_percentage || 0) >= 30 ? "medium" : "low"
                  }>{Number(selected.risk_percentage || 0).toFixed(2)}%</strong>
                </div>
                <div className="mytx-risk-track">
                  <span style={{ width: `${Math.min(100, Math.max(0, Number(selected.risk_percentage || 0)))}%` }} />
                </div>
                <small>Risk percentage returned by the prediction API. It is a model estimate, not a guarantee.</small>
              </div>
              <div className="mytx-detail-list">
                <div><span>Decision</span><strong>{decisionOf(selected)}</strong></div>
                <div><span>AI model</span><strong>{selected.model || "Not provided"}</strong></div>
              </div>
            </div>

            <div className="mytx-detail-section mytx-ai-explanation">
              <div className="mytx-ai-section-heading">
                <div>
                  <h3><Info size={17} /> AI decision explanation</h3>
                  <p>Understand which transaction features influenced the model.</p>
                </div>
                <span className="mytx-shap-badge">
                  {explanation?.method || "AI EXPLANATION"}
                </span>
              </div>

              {topFeatures.length > 0 ? (
                <>
                  <div className="mytx-explanation-subtitle">Top contributing features</div>
                  <div className="mytx-shap-list">
                    {topFeatures.map((feature, index) => {
                      const increases = feature.direction === "increases" ||
                        Number(feature.shap_value) > 0;

                      return (
                        <div className="mytx-shap-item" key={`${feature.feature || "feature"}-${index}`}>
                          <div className="mytx-shap-top">
                            <div>
                              <strong>{feature.label || feature.feature || "Feature"}</strong>
                              <small>Observed value: {featureValue(feature.value)}</small>
                            </div>
                            <span className={increases ? "mytx-impact-up" : "mytx-impact-down"}>
                              {Number(feature.shap_value) > 0 ? "+" : ""}
                              {Number(feature.shap_value || 0).toFixed(4)}
                            </span>
                          </div>
                          <div className="mytx-shap-track">
                            <span
                              className={increases ? "increase" : "decrease"}
                              style={{ width: `${featureWidth(feature, topFeatures)}%` }}
                            />
                          </div>
                          <small className="mytx-impact-description">
                            {feature.effect ||
                              (increases ? "Increases fraud score" : "Decreases fraud score")}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="mytx-explanation-unavailable">
                  Structured SHAP feature contributions are not available for this transaction.
                </div>
              )}

              {allContributions.length > 0 && (
                <details className="mytx-all-contributions">
                  <summary>
                    All contributions
                    <span>{allContributions.length} features</span>
                  </summary>
                  <div className="mytx-contribution-list">
                    {allContributions.map((feature, index) => (
                      <div key={`${feature.feature || "contribution"}-${index}`}>
                        <div>
                          <strong>{feature.label || feature.feature || "Feature"}</strong>
                          <small>Value: {featureValue(feature.value)}</small>
                        </div>
                        <span className={
                          Number(feature.shap_value) > 0
                            ? "mytx-impact-up" : "mytx-impact-down"
                        }>
                          {Number(feature.shap_value) > 0 ? "+" : ""}
                          {Number(feature.shap_value || 0).toFixed(4)}
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {explanationSummary.length > 0 && (
                <div className="mytx-model-summary">
                  <strong>Model summary</strong>
                  <ul>
                    {explanationSummary.map((item, index) => (
                      <li key={index}>{String(item)}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mytx-method-note">
                Explanation method: {explanation?.method || "Not provided"}
              </div>
            </div>

            <div className="mytx-detail-section mytx-behaviour-card">
              <div className="mytx-ai-section-heading">
                <div>
                  <h3><Activity size={17} /> Behaviour analysis</h3>
                  <p>Comparison against your recorded transaction patterns.</p>
                </div>
                <span className={`mytx-behaviour-badge ${
                  behaviour?.risk_level === "HIGH" ? "high" :
                  behaviour?.risk_level === "MEDIUM" ? "medium" : "low"
                }`}>
                  {behaviour?.risk_level || "UNAVAILABLE"}
                </span>
              </div>

              {behaviour ? (
                <>
                  <div className="mytx-behaviour-stats">
                    <div>
                      <span>Behaviour score</span>
                      <strong>{Number(behaviour.behaviour_score || 0).toFixed(0)}<small>/100</small></strong>
                    </div>
                    <div>
                      <span>History analysed</span>
                      <strong>{Number(behaviour.history_count || 0).toLocaleString("en-IN")}</strong>
                    </div>
                    <div>
                      <span>Anomaly detected</span>
                      <strong className={behaviour.is_anomaly ? "mytx-anomaly-yes" : "mytx-anomaly-no"}>
                        {behaviour.is_anomaly ? "Yes" : "No"}
                      </strong>
                    </div>
                  </div>

                  <div className="mytx-behaviour-track">
                    <span style={{
                      width: `${Math.min(100, Math.max(0, Number(behaviour.behaviour_score || 0)))}%`
                    }} />
                  </div>

                  {behaviour.baseline && (
                    <div className="mytx-baseline">
                      <strong>Personal baseline</strong>
                      <div>
                        <span>Median transaction amount</span>
                        <b>{money(behaviour.baseline.median_transaction_amount)}</b>
                      </div>
                      <div>
                        <span>Known merchants</span>
                        <b>{behaviour.baseline.known_merchants ?? "—"}</b>
                      </div>
                      <div>
                        <span>Recorded active hours</span>
                        <b>
                          {Array.isArray(behaviour.baseline.recorded_active_hours)
                            ? behaviour.baseline.recorded_active_hours.join(", ") + ":00"
                            : "—"}
                        </b>
                      </div>
                    </div>
                  )}

                  <div className="mytx-behaviour-message">
                    {behaviour.message || "Behaviour analysis was completed."}
                  </div>

                  {Array.isArray(behaviour.reasons) && behaviour.reasons.length > 0 && (
                    <div className="mytx-behaviour-reasons">
                      <strong>Detected behavioural factors</strong>
                      <ul>
                        {behaviour.reasons.map((reason, index) => (
                          <li key={index}>
                            {typeof reason === "string"
                              ? reason
                              : reason.message || reason.description || JSON.stringify(reason)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className="mytx-explanation-unavailable">
                  No saved behavioural analysis is available for this transaction.
                </div>
              )}
            </div>

            <div className="mytx-drawer-footer">
              <Fingerprint size={17} />
              <span>Personal record retrieved from your authenticated DT-UPI transaction history.</span>
            </div>

            <button className="mytx-done-btn" onClick={() => setSelected(null)}>
              Close transaction details
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
