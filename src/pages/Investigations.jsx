import { API_BASE as API_URL } from "../config/api.js";

import { useEffect, useState } from "react";
import {
  ShieldAlert,
  Search,
  RefreshCw,
  AlertTriangle,
  Clock,
  Activity,
  Eye,
  X,
  FileSearch,
  CheckCircle2,
} from "lucide-react";

import "./Investigations.css";



function formatAmount(value) {
  if (value === null || value === undefined) {
    return "Not available";
  }

  return Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

function getInvestigatorGuidance(decision) {
  if (decision === "BLOCK") {
    return "Review the transaction evidence and verify the activity before taking action. This is a simulated model decision.";
  }

  if (decision === "REVIEW") {
    return "Manually verify the transaction amount, transaction type, sender activity and merchant details.";
  }

  return "No investigation action is currently recommended by the model.";
}

function Investigations() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selectedCase, setSelectedCase] = useState(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");


  const fetchCases = async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/investigations`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        throw new Error("Unable to load investigation cases.");
      }

      const data = await response.json();
      const updatedCases = Array.isArray(data) ? data : [];

      setCases(updatedCases);

      const requestedCaseId = sessionStorage.getItem("dtupi_selected_investigation_case");

      if (requestedCaseId) {
        const matchingCase = updatedCases.find(
          (item) => String(item.case_id) === String(requestedCaseId)
        );

        if (matchingCase) {
          setSelectedCase(matchingCase);
          sessionStorage.removeItem("dtupi_selected_investigation_case");
        } else {
          setSelectedCase((current) => {
            if (!current) return null;
            return updatedCases.find(
              (item) => String(item.case_id) === String(current.case_id)
            ) || current;
          });
        }
      } else {
        setSelectedCase((current) => {
          if (!current) return null;
          return updatedCases.find(
            (item) => String(item.case_id) === String(current.case_id)
          ) || current;
        });
      }
    } catch (err) {
      setError(err.message || "Backend connection failed.");
    } finally {
      setLoading(false);
    }
  };

  const updateCaseStatus = async (nextStatus) => {
    if (!selectedCase || savingStatus) return;

    try {
      setSavingStatus(true);
      setStatusError("");

      const response = await fetch(
        `${API_URL}/investigations/${selectedCase.case_id}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to update investigation status."
        );
      }

      setCases((current) =>
        current.map((item) =>
          item.case_id === data.case_id ? data : item
        )
      );

      setSelectedCase(data);
    } catch (err) {
      setStatusError(err.message || "Status update failed.");
    } finally {
      setSavingStatus(false);
    }
  };

  useEffect(() => {
    fetchCases();
  }, []);

  const filteredCases = cases.filter((item) => {
    const evidence = item.evidence || {};
    const searchTerm = search.toLowerCase();

    const transactionId = String(item.transaction_id || "").toLowerCase();
    const merchant = String(evidence.merchant || "").toLowerCase();

    const matchesSearch =
      transactionId.includes(searchTerm) ||
      merchant.includes(searchTerm);

    const matchesFilter =
      filter === "ALL" ||
      item.status === filter ||
      item.severity === filter;

    return matchesSearch && matchesFilter;
  });

  const openCases = cases.filter(
    (item) => item.status === "OPEN"
  ).length;

  const highCases = cases.filter(
    (item) => item.severity === "HIGH"
  ).length;

  const mediumCases = cases.filter(
    (item) => item.severity === "MEDIUM"
  ).length;

  const evidence = selectedCase?.evidence || {};

  // Supports both current and older saved evidence formats.
  const shapFeatures = Array.isArray(evidence.top_features)
    ? evidence.top_features
    : Array.isArray(evidence.explanation?.top_features)
      ? evidence.explanation.top_features
      : [];

  const maxShapValue = Math.max(
    ...shapFeatures.map((feature) =>
      Math.abs(Number(feature.shap_value || 0))
    ),
    0.000001
  );

  return (
    <div className="investigation-page">

      {/* Header */}
      <div className="investigation-header">
        <div>
          <div className="investigation-eyebrow">
            <ShieldAlert size={15} />
            AI SECURITY CENTER
          </div>

          <h1>Fraud Investigations</h1>

          <p>
            Review suspicious transactions and inspect AI-generated evidence.
          </p>
        </div>

        <button
          className="investigation-refresh"
          onClick={fetchCases}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {/* Statistics */}
      <div className="investigation-stats">

        <div className="investigation-stat">
          <span className="stat-icon blue">
            <FileSearch />
          </span>

          <div>
            <p>Total Cases</p>
            <h2>{cases.length}</h2>
          </div>
        </div>

        <div className="investigation-stat">
          <span className="stat-icon orange">
            <Clock />
          </span>

          <div>
            <p>Open Cases</p>
            <h2>{openCases}</h2>
          </div>
        </div>

        <div className="investigation-stat">
          <span className="stat-icon red">
            <AlertTriangle />
          </span>

          <div>
            <p>High Severity</p>
            <h2>{highCases}</h2>
          </div>
        </div>

        <div className="investigation-stat">
          <span className="stat-icon purple">
            <Activity />
          </span>

          <div>
            <p>Medium Severity</p>
            <h2>{mediumCases}</h2>
          </div>
        </div>

      </div>

      {/* Search and Filter */}
      <div className="investigation-toolbar">

        <div className="investigation-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search transaction or merchant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="ALL">All Cases</option>
          <option value="OPEN">Open</option>
          <option value="HIGH">High Severity</option>
          <option value="MEDIUM">Medium Severity</option>
        </select>

      </div>

      {/* Error */}
      {error && (
        <div className="investigation-error">
          {error}
          <button onClick={fetchCases}>Retry</button>
        </div>
      )}

      {/* Loading / Empty / Table */}
      {loading ? (
        <div className="investigation-empty">
          Loading investigation cases...
        </div>
      ) : filteredCases.length === 0 ? (
        <div className="investigation-empty">
          <ShieldAlert size={35} />
          <h3>No investigation cases found</h3>
          <p>Try another filter or refresh the case history.</p>
        </div>
      ) : (
        <div className="investigation-table-wrap">

          <table className="investigation-table">

            <thead>
              <tr>
                <th>CASE</th>
                <th>TRANSACTION</th>
                <th>MERCHANT</th>
                <th>RISK SCORE</th>
                <th>SEVERITY</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredCases.map((item) => {
                const itemEvidence = item.evidence || {};

                return (
                  <tr key={item.case_id}>

                    <td>#{item.case_id}</td>

                    <td className="investigation-id">
                      {item.transaction_id}
                    </td>

                    <td>
                      {itemEvidence.merchant || "Unknown"}
                    </td>

                    <td>
                      <strong>
                        {Number(
                          itemEvidence.risk_percentage || 0
                        ).toFixed(2)}%
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`severity-badge ${item.severity?.toLowerCase()}`}
                      >
                        {item.severity}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`case-status ${item.status?.toLowerCase()}`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="investigation-view"
                        onClick={() => setSelectedCase(item)}
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>

                  </tr>
                );
              })}
            </tbody>

          </table>
        </div>
      )}

      {/* Investigation Details Modal */}
      {selectedCase && (
        <div
          className="investigation-modal-overlay"
          onClick={() => setSelectedCase(null)}
        >

          <div
            className="investigation-modal"
            onClick={(e) => e.stopPropagation()}
          >

            {/* Modal Header */}
            <div className="investigation-modal-header">

              <div>
                <span>
                  INVESTIGATION CASE #{selectedCase.case_id}
                </span>

                <h2>{selectedCase.transaction_id}</h2>
              </div>

              <button
                onClick={() => setSelectedCase(null)}
                aria-label="Close investigation details"
              >
                <X />
              </button>

            </div>

            <div className="investigation-modal-body">

              {/* Transaction Details */}
              {Object.entries({
                Amount: formatAmount(evidence.amount),
                Merchant: evidence.merchant,
                "Transaction Type": evidence.transaction_type,
                "Fraud Score": evidence.fraud_probability,
                "Risk Percentage":
                  evidence.risk_percentage != null
                    ? `${evidence.risk_percentage}%`
                    : "Not available",
                Decision: evidence.decision,
                Model: evidence.model,
                "Explanation Method":
                  evidence.explanation_method ||
                  evidence.explanation?.method ||
                  "Not available",
              }).map(([label, value]) => (
                <div
                  className="investigation-detail"
                  key={label}
                >
                  <span>{label}</span>
                  <strong>{value ?? "Not available"}</strong>
                </div>
              ))}

              {/* Investigation Findings */}
              <div className="investigation-findings">

                <h3>
                  <AlertTriangle size={17} />
                  Investigation Findings
                </h3>

                {evidence.findings?.length ? (
                  evidence.findings.map((finding, index) => (
                    <p key={index}>• {finding}</p>
                  ))
                ) : (
                  <p>No findings recorded.</p>
                )}

              </div>

              {/* AI Risk Assessment */}
              <div className="investigation-findings">

                <h3>
                  <Activity size={17} />
                  AI Risk Assessment
                </h3>

                <p>
                  The model classified this transaction as{" "}
                  <strong>{evidence.decision || "UNKNOWN"}</strong>.
                </p>

                <p>
                  Risk score:{" "}
                  <strong>
                    {Number(
                      evidence.risk_percentage || 0
                    ).toFixed(2)}%
                  </strong>
                </p>

                <p>
                  This score represents the model's assessment,
                  not confirmed fraud.
                </p>

              </div>

              {/* Investigator Guidance */}
              <div className="investigation-findings">

                <h3>
                  <ShieldAlert size={17} />
                  Investigator Guidance
                </h3>

                <p>
                  {getInvestigatorGuidance(evidence.decision)}
                </p>

              </div>

              {/* Apple Liquid Glass SHAP Analysis */}
              <div className="shap-glass-card">

                <div className="shap-glass-heading">
                  <div className="shap-icon">
                    <Activity size={20} />
                  </div>

                  <div>
                    <h3>AI Feature Intelligence</h3>
                    <p>SHAP contribution analysis</p>
                  </div>
                </div>

                <div className="shap-intro">
                  <span className="shap-live-dot" />
                  Features influencing the model prediction
                </div>

                {shapFeatures.length > 0 ? (
                  shapFeatures.map((feature, index) => {
                    const shapValue = Number(
                      feature.shap_value || 0
                    );

                    const barWidth =
                      (Math.abs(shapValue) / maxShapValue) * 100;

                    const isPositive = shapValue >= 0;

                    return (
                      <div
                        className="shap-feature"
                        key={`${feature.feature || feature.label || "feature"}-${index}`}
                      >

                        <div className="shap-feature-info">
                          <span>
                            {feature.label ||
                              feature.feature ||
                              "Unknown feature"}
                          </span>

                          <strong
                            className={
                              isPositive
                                ? "shap-positive"
                                : "shap-negative"
                            }
                          >
                            {shapValue > 0 ? "+" : ""}
                            {shapValue.toFixed(6)}
                          </strong>
                        </div>

                        <div className="shap-track">
                          <div
                            className={`shap-fill ${
                              isPositive ? "positive" : "negative"
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>

                        <p className="shap-effect">
                          {feature.effect ||
                            (isPositive
                              ? "Increases fraud score"
                              : "Decreases fraud score")}
                        </p>

                      </div>
                    );
                  })
                ) : (
                  <p>
                    Structured SHAP contributions are unavailable
                    for this case.
                  </p>
                )}

                <div className="shap-disclaimer">
                  SHAP values explain how features influenced the
                  model's prediction. They do not establish confirmed fraud.
                </div>

              </div>

              {/* Investigation Case Management */}
              <div className="investigation-findings investigation-case-management">
                <h3>
                  <FileSearch size={17} />
                  Case Management
                </h3>

                <p>
                  Current Status:{" "}
                  <strong>{selectedCase.status || "OPEN"}</strong>
                </p>

                {selectedCase.status === "OPEN" && (
                  <button
                    type="button"
                    onClick={() => updateCaseStatus("UNDER REVIEW")}
                    disabled={savingStatus}
                  >
                    {savingStatus ? "Updating..." : "Start Review"}
                  </button>
                )}

                {selectedCase.status === "UNDER REVIEW" && (
                  <button
                    type="button"
                    onClick={() => updateCaseStatus("CLOSED")}
                    disabled={savingStatus}
                  >
                    {savingStatus ? "Updating..." : "Close Case"}
                  </button>
                )}

                {selectedCase.status === "CLOSED" && (
                  <p>This investigation case has been closed.</p>
                )}

                {statusError && (
                  <p role="alert" style={{ color: "#dc2626" }}>
                    {statusError}
                  </p>
                )}
              </div>

              {/* Created Date */}
              <div className="investigation-created">

                <CheckCircle2 size={16} />

                Created:{" "}
                {selectedCase.created_at
                  ? new Date(
                      selectedCase.created_at
                    ).toLocaleString()
                  : "Not available"}

              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default Investigations;
