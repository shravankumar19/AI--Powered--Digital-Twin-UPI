import { API_BASE as API_URL } from "../config/api.js";

import { useEffect, useMemo, useState } from "react";

import {
  Search,
  Filter,
  Download,
  ArrowLeftRight,
  ReceiptText,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  X,
  ShieldAlert,
  Clock3,
  Store,
  Activity,
  ArrowDownLeft,
  CalendarDays,
  Fingerprint,
  CircleCheck,
  BrainCircuit
} from "lucide-react";

import "./Transactions.css";



export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [type, setType] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchTransactions() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/transactions`, {
          credentials: "include"
        });

        if (!response.ok) {
          throw new Error(
            response.status === 401
              ? "Authentication required. Please log in again."
              : "Could not load transaction history."
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid transaction data received.");
        }

        const formattedTransactions = data.map((tx) => ({
          ...tx,
          id: tx.transaction_id,
          amount: tx.amount,
          merchant: tx.merchant,
          type: tx.transaction_type,
          timestamp: tx.timestamp,
          risk: tx.risk_percentage,
          decision: tx.decision,
          status:
            tx.decision === "APPROVE"
              ? "Normal"
              : tx.decision === "BLOCK"
                ? "Blocked"
                : "Review"
        }));

        if (!active) return;

        setTransactions(formattedTransactions);

        const requestedId = sessionStorage.getItem(
          "dtupi_selected_transaction"
        );

        if (requestedId) {
          const matched = formattedTransactions.find(
            (tx) =>
              String(tx.id).toLowerCase() ===
              String(requestedId).toLowerCase()
          );

          if (matched) {
            setSelectedTransaction(matched);
            setSearch(String(requestedId));
          } else {
            setSearch(String(requestedId));
            setError(
              `Transaction ${requestedId} was not found in saved backend records.`
            );
          }

          sessionStorage.removeItem("dtupi_selected_transaction");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to connect to the API.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchTransactions();

    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  // Lock background scrolling while the drawer is open.
  useEffect(() => {
    if (!selectedTransaction) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSelectedTransaction(null);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedTransaction]);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      const query = search.toLowerCase();

      const matchesSearch =
        String(tx.id || "").toLowerCase().includes(query) ||
        String(tx.merchant || "").toLowerCase().includes(query);

      const matchesStatus =
        status === "All" || tx.status === status;

      const matchesType =
        type === "All" || tx.type === type;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [transactions, search, status, type]);

  const totalValue = transactions.reduce(
    (sum, tx) => sum + Number(tx.amount || 0),
    0
  );

  const normalCount = transactions.filter(
    (tx) => tx.status === "Normal"
  ).length;

  const reviewCount = transactions.filter(
    (tx) => tx.status === "Review"
  ).length;

  const blockedCount = transactions.filter(
    (tx) => tx.status === "Blocked"
  ).length;

  const exportCSV = () => {
    const headers = [
      "Transaction ID",
      "Amount",
      "Merchant",
      "Type",
      "Timestamp",
      "Risk Percentage",
      "AI Decision",
      "Status"
    ];

    const rows = filtered.map((tx) => [
      tx.id,
      tx.amount,
      tx.merchant,
      tx.type,
      tx.timestamp,
      tx.risk,
      tx.decision,
      tx.status
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "upi-twin-transactions.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("All");
    setType("All");
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
      return timestamp || "N/A";
    }

    return date.toLocaleString("en-IN");
  };

  const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2
    });

  const closeTransactionDetails = () => {
    setSelectedTransaction(null);
  };

  const getDecisionClass = (decision) => {
    if (decision === "APPROVE") return "approved";
    if (decision === "BLOCK") return "blocked";
    return "review";
  };

  return (
    <div className="tx-page">

      <div className="tx-header">
        <div>
          <span className="tx-eyebrow">
            PAYMENT OPERATIONS / DATA EXPLORER
          </span>

          <h1>Transactions Explorer</h1>

          <p>
            Monitor, search and analyze AI-processed virtual
            payment transactions.
          </p>
        </div>

        <span className={`tx-demo-status ${
          loading ? "connecting" : error ? "disconnected" : "connected"
        }`}>
          <span className="tx-status-dot" />
          {loading ? "CONNECTING..." : error ? "DATABASE UNAVAILABLE" : "DATABASE CONNECTED"}
        </span>
      </div>

      {error && (
        <div className="tx-error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <div className="tx-stats-grid">

        <div className="tx-stat-card">
          <div className="tx-stat-top">
            <span>Total Events</span>
            <div className="tx-stat-icon blue">
              <ReceiptText size={19} />
            </div>
          </div>
          <h2>{transactions.length.toLocaleString("en-IN")}</h2>
          <p>Saved AI transaction records</p>
        </div>

        <div className="tx-stat-card">
          <div className="tx-stat-top">
            <span>Approved</span>
            <div className="tx-stat-icon green">
              <CheckCircle2 size={19} />
            </div>
          </div>
          <h2>{normalCount}</h2>
          <p>Approved by XGBoost</p>
        </div>

        <div className="tx-stat-card">
          <div className="tx-stat-top">
            <span>Review Required</span>
            <div className="tx-stat-icon orange">
              <AlertTriangle size={19} />
            </div>
          </div>
          <h2>{reviewCount}</h2>
          <p>Flagged for manual review</p>
        </div>

        <div className="tx-stat-card">
          <div className="tx-stat-top">
            <span>Total Value</span>
            <div className="tx-stat-icon purple">
              <Wallet size={19} />
            </div>
          </div>
          <h2>
            ₹{totalValue.toLocaleString("en-IN", {
              maximumFractionDigits: 2
            })}
          </h2>
          <p>Combined simulated transaction value</p>
        </div>

      </div>

      <div className="tx-table-panel">

        <div className="tx-panel-heading">
          <div>
            <h3>Transaction Records</h3>
            <p>Explore your saved AI prediction history.</p>
          </div>

          <div className="tx-panel-actions">
            <button
              type="button"
              className="tx-refresh-btn"
              onClick={() => setRefreshTrigger((value) => value + 1)}
              disabled={loading}
            >
              <Activity size={16} />
              {loading ? "Refreshing..." : "Refresh"}
            </button>

            <button
              className="tx-export-btn"
              onClick={exportCSV}
              disabled={filtered.length === 0}
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </div>

        <div className="tx-toolbar">

          <div className="tx-search">
            <Search size={18} />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search transaction ID or merchant..."
            />

            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="tx-filter">
            <Filter size={17} />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="All">All Status</option>
              <option value="Normal">Approved</option>
              <option value="Review">Review</option>
              <option value="Blocked">Blocked</option>
            </select>
          </div>

          <div className="tx-filter">
            <ArrowLeftRight size={17} />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="All">All Types</option>

              {[...new Set(
                transactions.map((tx) => tx.type).filter(Boolean)
              )].map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <button
            className="tx-clear-btn"
            onClick={clearFilters}
          >
            Clear
          </button>

        </div>

        <div className="tx-results">
          {loading ? (
            "Loading database records..."
          ) : (
            <>
              Showing <strong>{filtered.length}</strong> of{" "}
              <strong>{transactions.length}</strong> saved transactions
            </>
          )}
        </div>

        <div className="tx-table-wrap">
          <table className="tx-table">

            <thead>
              <tr>
                <th>TRANSACTION ID</th>
                <th>AMOUNT</th>
                <th>MERCHANT</th>
                <th>TYPE</th>
                <th>TIME</th>
                <th>RISK</th>
                <th>AI DECISION</th>
                <th>STATUS</th>
              </tr>
            </thead>

            <tbody>

              {!loading && filtered.map((tx) => (
                <tr
                  key={tx.id}
                  onClick={() => setSelectedTransaction(tx)}
                  style={{ cursor: "pointer" }}
                  title="Click to view transaction details"
                >
                  <td className="tx-id">{tx.id}</td>

                  <td className="tx-amount">
                    ₹{formatAmount(tx.amount)}
                  </td>

                  <td>{tx.merchant || "N/A"}</td>

                  <td>
                    <span className="tx-type">
                      {tx.type || "N/A"}
                    </span>
                  </td>

                  <td className="tx-time">
                    {formatTime(tx.timestamp)}
                  </td>

                  <td>
                    {Number(tx.risk || 0).toFixed(2)}%
                  </td>

                  <td>{tx.decision || "N/A"}</td>

                  <td>
                    <span
                      className={`tx-status ${
                        tx.status === "Normal"
                          ? "normal"
                          : tx.status === "Blocked"
                            ? "blocked"
                            : "review"
                      }`}
                    >
                      {tx.status === "Normal" ? (
                        <CheckCircle2 size={13} />
                      ) : (
                        <AlertTriangle size={13} />
                      )}
                      {tx.status}
                    </span>
                  </td>
                </tr>
              ))}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan="8" className="tx-empty">
                    <Search size={24} />
                    <strong>No transactions found</strong>
                    <span>
                      {error
                        ? "Check that the FastAPI backend is running."
                        : "Try changing your search or filters."}
                    </span>
                    <button onClick={clearFilters}>
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan="8" className="tx-empty">
                    Loading saved transactions...
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>

        <div className="tx-footer">
          <span>UPI Twin · Transaction Explorer</span>
          <span>SQLite database · AI simulation records</span>
        </div>

      </div>

      {/* RIGHT-SIDE TRANSACTION DRAWER */}
      {selectedTransaction && (
        <div
          className="tx-detail-overlay"
          onClick={closeTransactionDetails}
        >
          <aside
            className="tx-detail-drawer"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-detail-title"
          >

            <div className="tx-drawer-header">
              <div>
                <span className="tx-eyebrow">
                  PAYMENT INTELLIGENCE
                </span>
                <h2 id="tx-detail-title">
                  Transaction Details
                </h2>
                <p>{selectedTransaction.id}</p>
              </div>

              <button
                type="button"
                onClick={closeTransactionDetails}
                aria-label="Close transaction details"
              >
                <X size={21} />
              </button>
            </div>

            <div className="tx-drawer-body">

              {/* PAYMENT SUMMARY */}
              <section className="tx-payment-card">

                <div className="tx-payment-brand">
                  <div className="tx-merchant-icon">
                    <Store size={21} />
                  </div>

                  <div className="tx-payment-merchant">
                    <strong>
                      {selectedTransaction.merchant || "Virtual Merchant"}
                    </strong>
                    <span>Virtual payment transaction</span>
                  </div>

                  <span
                    className={`tx-drawer-status ${getDecisionClass(
                      selectedTransaction.decision
                    )}`}
                  >
                    {selectedTransaction.status}
                  </span>
                </div>

                <div className="tx-payment-amount">
                  ₹{formatAmount(selectedTransaction.amount)}
                </div>

                <div className="tx-payment-caption">
                  Simulated transaction amount
                </div>

                <div className="tx-payment-divider" />

                <div className="tx-payment-meta">
                  <div>
                    <span>Transaction type</span>
                    <strong>{selectedTransaction.type || "N/A"}</strong>
                  </div>

                  <div>
                    <span>AI decision</span>
                    <strong>{selectedTransaction.decision || "N/A"}</strong>
                  </div>
                </div>

              </section>

              {/* TRANSACTION TIMELINE */}
              <section className="tx-drawer-section">

                <div className="tx-section-title">
                  <Clock3 size={17} />
                  <h3>Transaction Timeline</h3>
                </div>

                <div className="tx-timeline">

                  <div className="tx-timeline-item">
                    <div className="tx-timeline-icon complete">
                      <ArrowDownLeft size={16} />
                    </div>

                    <div className="tx-timeline-content">
                      <strong>Transaction recorded</strong>
                      <span>
                        Transaction information received by DT-UPI.
                      </span>
                      <small>
                        {formatTime(selectedTransaction.timestamp)}
                      </small>
                    </div>
                  </div>

                  <div className="tx-timeline-item">
                    <div
                      className={`tx-timeline-icon ${
                        selectedTransaction.decision === "BLOCK"
                          ? "blocked"
                          : selectedTransaction.decision === "REVIEW"
                            ? "review"
                            : "complete"
                      }`}
                    >
                      {selectedTransaction.decision === "APPROVE" ? (
                        <CircleCheck size={16} />
                      ) : (
                        <ShieldAlert size={16} />
                      )}
                    </div>

                    <div className="tx-timeline-content">
                      <strong>AI risk assessment completed</strong>
                      <span>
                        XGBoost evaluated the transaction.
                      </span>
                      <small>
                        Decision: {selectedTransaction.decision || "N/A"}
                      </small>
                    </div>
                  </div>

                </div>

              </section>

              {/* PAYMENT DETAILS */}
              <section className="tx-drawer-section">

                <div className="tx-section-title">
                  <ReceiptText size={17} />
                  <h3>Payment Details</h3>
                </div>

                <div className="tx-detail-list">

                  <div>
                    <span>
                      <Fingerprint size={15} />
                      Transaction reference
                    </span>
                    <strong>{selectedTransaction.id || "N/A"}</strong>
                  </div>

                  <div>
                    <span>
                      <Store size={15} />
                      Merchant
                    </span>
                    <strong>
                      {selectedTransaction.merchant || "N/A"}
                    </strong>
                  </div>

                  <div>
                    <span>
                      <ArrowLeftRight size={15} />
                      Transaction category
                    </span>
                    <strong>{selectedTransaction.type || "N/A"}</strong>
                  </div>

                  <div>
                    <span>
                      <CalendarDays size={15} />
                      Transaction date
                    </span>
                    <strong>
                      {formatTime(selectedTransaction.timestamp)}
                    </strong>
                  </div>

                  <div>
                    <span>
                      <Wallet size={15} />
                      Recorded amount
                    </span>
                    <strong>
                      ₹{formatAmount(selectedTransaction.amount)}
                    </strong>
                  </div>

                </div>

              </section>

              {/* AI RISK ASSESSMENT */}
              <section className="tx-drawer-section tx-ai-section">

                <div className="tx-section-title">
                  <ShieldAlert size={18} />
                  <h3>AI Risk Assessment</h3>
                </div>

                <div className="tx-risk-score-row">
                  <div>
                    <span>Model risk score</span>
                    <strong>
                      {Number(selectedTransaction.risk || 0).toFixed(2)}%
                    </strong>
                  </div>

                  <span
                    className={`tx-drawer-status ${getDecisionClass(
                      selectedTransaction.decision
                    )}`}
                  >
                    {selectedTransaction.decision || "N/A"}
                  </span>
                </div>

                <div className="tx-risk-track">
                  <div
                    className={`tx-risk-fill ${getDecisionClass(
                      selectedTransaction.decision
                    )}`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          Number(selectedTransaction.risk || 0)
                        )
                      )}%`
                    }}
                  />
                </div>

                <div className="tx-ai-note">
                  <Activity size={17} />
                  <span>
                    This is the model's simulated risk score and decision,
                    not a verified real-world fraud determination.
                  </span>
                </div>

              </section>

                {/* SAVED SHAP EXPLANATION */}
                <section className="tx-drawer-section tx-shap-section">
                  <div className="tx-section-title">
                    <BrainCircuit size={18} />
                    <h3>Model Explainability</h3>
                  </div>

                  <div className="tx-shap-method">
                    <span>Explanation method</span>
                    <strong>{selectedTransaction.explanation?.method || "Not available"}</strong>
                  </div>

                  {Array.isArray(selectedTransaction.explanation?.top_features) &&
                   selectedTransaction.explanation.top_features.length > 0 ? (
                    <div className="tx-shap-list">
                      {selectedTransaction.explanation.top_features.map((feature, index) => (
                        <div className="tx-shap-item" key={`${feature.feature || "feature"}-${index}`}>
                          <div className="tx-shap-item-heading">
                            <strong>{feature.label || feature.feature || "Feature"}</strong>
                            <span className={
                              feature.direction === "increases"
                                ? "tx-shap-positive"
                                : feature.direction === "decreases"
                                  ? "tx-shap-negative"
                                  : "tx-shap-neutral"
                            }>
                              {feature.direction || "neutral"}
                            </span>
                          </div>
                          <div className="tx-shap-values">
                            <span>Input: {feature.value == null ? "N/A" : String(feature.value)}</span>
                            <strong>SHAP: {Number(feature.shap_value || 0).toFixed(6)}</strong>
                          </div>
                          <p>{feature.effect || "Contribution not specified."}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="tx-shap-unavailable">
                      No saved SHAP feature explanation is available for this transaction.
                    </p>
                  )}

                  {Array.isArray(selectedTransaction.explanation?.summary) &&
                   selectedTransaction.explanation.summary.length > 0 && (
                    <div className="tx-shap-summary">
                      <strong>Model explanation summary</strong>
                      <ul>
                        {selectedTransaction.explanation.summary.map((reason, index) => (
                          <li key={index}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedTransaction.explanation?.behaviour_analysis && (
                    <div className="tx-behaviour-card">
                      <strong>Behaviour analysis</strong>
                      <div className="tx-behaviour-grid">
                        <div>
                          <span>Status</span>
                          <strong>{selectedTransaction.explanation.behaviour_analysis.status || "N/A"}</strong>
                        </div>
                        <div>
                          <span>Anomaly detected</span>
                          <strong>
                            {selectedTransaction.explanation.behaviour_analysis.is_anomaly == null
                              ? "N/A"
                              : selectedTransaction.explanation.behaviour_analysis.is_anomaly ? "Yes" : "No"}
                          </strong>
                        </div>
                        <div>
                          <span>Behaviour score</span>
                          <strong>{selectedTransaction.explanation.behaviour_analysis.behaviour_score ?? "N/A"}</strong>
                        </div>
                        <div>
                          <span>Risk level</span>
                          <strong>{selectedTransaction.explanation.behaviour_analysis.risk_level || "N/A"}</strong>
                        </div>
                      </div>
                      {selectedTransaction.explanation.behaviour_analysis.message && (
                        <p>{selectedTransaction.explanation.behaviour_analysis.message}</p>
                      )}
                    </div>
                  )}

                  <div className="tx-shap-note">
                    SHAP values describe how model features contributed to this prediction.
                    They are not causal proof or a verified real-world fraud determination.
                  </div>
                </section>

                {/* MODEL AND SIMULATION METADATA */}
                <section className="tx-drawer-section">
                  <div className="tx-section-title">
                    <Activity size={17} />
                    <h3>Model & Record Metadata</h3>
                  </div>
                  <div className="tx-detail-list">
                    <div>
                      <span>Model</span>
                      <strong>{selectedTransaction.model || "N/A"}</strong>
                    </div>
                    <div>
                      <span>Fraud probability</span>
                      <strong>
                        {selectedTransaction.fraud_probability == null
                          ? "N/A"
                          : `${(Number(selectedTransaction.fraud_probability) * 100).toFixed(2)}%`}
                      </strong>
                    </div>
                    <div>
                      <span>Simulation record</span>
                      <strong>
                        {selectedTransaction.simulation == null
                          ? "N/A"
                          : selectedTransaction.simulation ? "Yes" : "No"}
                      </strong>
                    </div>
                    <div>
                      <span>Scenario</span>
                      <strong>{selectedTransaction.simulation_scenario || "UNSPECIFIED"}</strong>
                    </div>
                  </div>
                </section>

            </div>

            <div className="tx-drawer-footer">
              <ShieldAlert size={17} />
              <span>
                DT-UPI · AI-generated simulated transaction analysis
              </span>
            </div>

          </aside>
        </div>
      )}

    </div>
  );
}
