import { API_BASE as API_URL } from "../config/api.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download, FileSpreadsheet, RefreshCw, Search,
  ShieldAlert, Activity, CalendarDays
} from "lucide-react";
import "./ReportsExports.css";



function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCSV(filename, headers, rows) {
  const content = [
    headers.map(csvCell).join(","),
    ...rows.map(row => headers.map(header => csvCell(row[header])).join(","))
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function dateValue(value) {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

export default function ReportsExports() {
  const [transactions, setTransactions] = useState([]);
  const [cases, setCases] = useState([]);
  const [reportType, setReportType] = useState("transactions");
  const [status, setStatus] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    setExportMessage("");

    try {
      const [transactionResponse, caseResponse] = await Promise.all([
        fetch(`${API_URL}/transactions`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        }),
        fetch(`${API_URL}/investigations`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        })
      ]);

      if (!transactionResponse.ok || !caseResponse.ok) {
        throw new Error("Unable to retrieve reports. Check your analyst login and backend.");
      }

      const [transactionData, caseData] = await Promise.all([
        transactionResponse.json(),
        caseResponse.json()
      ]);

      if (!Array.isArray(transactionData) || !Array.isArray(caseData)) {
        throw new Error("Unexpected report data received from the backend.");
      }

      setTransactions(transactionData);
      setCases(caseData);
    } catch (err) {
      setError(err.message || "Backend connection failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const sourceRows = reportType === "transactions" ? transactions : cases;

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();

    return sourceRows.filter(row => {
      const evidence = row.evidence || {};
      const rowDate = dateValue(
        reportType === "transactions" ? row.timestamp : row.created_at
      );

      const statusValue = reportType === "transactions"
        ? row.decision
        : row.status;

      const identifier = reportType === "transactions"
        ? row.transaction_id
        : row.case_id;

      const searchable = [
        identifier,
        row.merchant,
        evidence.merchant,
        row.transaction_type,
        row.decision,
        row.status,
        row.severity
      ].join(" ").toLowerCase();

      const matchesSearch = !term || searchable.includes(term);
      const matchesStatus = status === "ALL" || statusValue === status;
      const matchesFrom = !fromDate || (rowDate && rowDate >= fromDate);
      const matchesTo = !toDate || (rowDate && rowDate <= toDate);

      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });
  }, [sourceRows, reportType, search, status, fromDate, toDate]);

  const exportReport = () => {
    if (!filteredRows.length) {
      setExportMessage("There are no records matching these filters.");
      return;
    }

    let headers;
    let rows;

    if (reportType === "transactions") {
      headers = [
        "transaction_id", "amount", "merchant", "transaction_type",
        "fraud_probability", "risk_percentage", "decision",
        "timestamp", "model", "simulation"
      ];
      rows = filteredRows.map(row => ({
        transaction_id: row.transaction_id,
        amount: row.amount,
        merchant: row.merchant,
        transaction_type: row.transaction_type || row.type,
        fraud_probability: row.fraud_probability,
        risk_percentage: row.risk_percentage,
        decision: row.decision,
        timestamp: row.timestamp,
        model: row.model,
        simulation: row.simulation
      }));
    } else {
      headers = [
        "case_id", "transaction_id", "severity", "status",
        "merchant", "amount", "decision", "created_at"
      ];
      rows = filteredRows.map(row => {
        const evidence = row.evidence || {};
        return {
          case_id: row.case_id,
          transaction_id: row.transaction_id,
          severity: row.severity,
          status: row.status,
          merchant: evidence.merchant,
          amount: evidence.amount,
          decision: evidence.decision,
          created_at: row.created_at
        };
      });
    }

    const date = new Date().toISOString().slice(0, 10);
    downloadCSV(`dt-upi-${reportType}-report-${date}.csv`, headers, rows);
    setExportMessage(`${filteredRows.length} records exported successfully.`);
  };

  const statusOptions = reportType === "transactions"
    ? ["ALL", "APPROVE", "REVIEW", "BLOCK"]
    : ["ALL", "OPEN", "UNDER REVIEW", "CLOSED"];

  return (
    <main className="reports-page">
      <header className="reports-header">
        <div>
          <span className="reports-eyebrow">ANALYST WORKSPACE</span>
          <h1>Reports &amp; Exports</h1>
          <p>Generate downloadable reports from saved transaction and investigation records.</p>
        </div>
        <button className="reports-refresh" onClick={loadReports} disabled={loading}>
          <RefreshCw size={16} className={loading ? "reports-spin" : ""} />
          Refresh
        </button>
      </header>

      {error && <div className="reports-error"><ShieldAlert size={18} />{error}</div>}

      <section className="reports-summary">
        <article><Activity /><span>Transactions available</span><strong>{transactions.length}</strong></article>
        <article><ShieldAlert /><span>Investigation cases</span><strong>{cases.length}</strong></article>
        <article><FileSpreadsheet /><span>Filtered records</span><strong>{filteredRows.length}</strong></article>
      </section>

      <section className="reports-panel">
        <div className="reports-panel-heading">
          <div>
            <h2>Build a report</h2>
            <p>Select a dataset, apply filters and export the matching records.</p>
          </div>
        </div>

        <div className="reports-type-switch">
          <button className={reportType === "transactions" ? "selected" : ""}
            onClick={() => { setReportType("transactions"); setStatus("ALL"); setExportMessage(""); }}>
            <Activity size={16} /> Transaction Report
          </button>
          <button className={reportType === "cases" ? "selected" : ""}
            onClick={() => { setReportType("cases"); setStatus("ALL"); setExportMessage(""); }}>
            <ShieldAlert size={16} /> Investigation Report
          </button>
        </div>

        <div className="reports-filters">
          <label>
            Search records
            <div className="reports-search">
              <Search size={16} />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Transaction ID, merchant or case..." />
            </div>
          </label>
          <label>
            {reportType === "transactions" ? "Decision" : "Case status"}
            <select value={status} onChange={e => setStatus(e.target.value)}>
              {statusOptions.map(option => <option key={option} value={option}>
                {option === "ALL" ? "All statuses" : option}
              </option>)}
            </select>
          </label>
          <label>
            <span><CalendarDays size={14} /> From date</span>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
          </label>
          <label>
            <span><CalendarDays size={14} /> To date</span>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} />
          </label>
        </div>

        {fromDate && toDate && fromDate > toDate && (
          <p className="reports-validation">The start date must be before the end date.</p>
        )}

        <div className="reports-export-row">
          <div>
            <strong>{filteredRows.length.toLocaleString("en-IN")} records</strong>
            <span> match your selected filters</span>
          </div>
          <button className="reports-export"
            onClick={exportReport}
            disabled={loading || Boolean(fromDate && toDate && fromDate > toDate)}>
            <Download size={17} /> Export CSV
          </button>
        </div>

        {exportMessage && <p className="reports-message">{exportMessage}</p>}
        {loading && <p className="reports-loading">Loading records from backend...</p>}
      </section>

      <section className="reports-preview">
        <div className="reports-preview-heading">
          <h2>Report Preview</h2>
          <span>Showing up to 10 matching records</span>
        </div>
        {loading ? null : filteredRows.length === 0 ? (
          <p className="reports-empty">No records match the selected filters.</p>
        ) : (
          <div className="reports-table-wrap">
            <table>
              <thead>
                {reportType === "transactions" ? (
                  <tr><th>Transaction ID</th><th>Merchant</th><th>Amount</th><th>Risk</th><th>Decision</th><th>Date</th></tr>
                ) : (
                  <tr><th>Case ID</th><th>Transaction ID</th><th>Severity</th><th>Status</th><th>Merchant</th><th>Date</th></tr>
                )}
              </thead>
              <tbody>
                {filteredRows.slice(0, 10).map((row, index) => {
                  const evidence = row.evidence || {};
                  return reportType === "transactions" ? (
                    <tr key={row.transaction_id || index}>
                      <td>{row.transaction_id || "—"}</td>
                      <td>{row.merchant || "—"}</td>
                      <td>{Number(row.amount || 0).toLocaleString("en-IN")}</td>
                      <td>{row.risk_percentage ?? "—"}%</td>
                      <td><span className={`reports-status ${String(row.decision || "").toLowerCase()}`}>{row.decision || "—"}</span></td>
                      <td>{row.timestamp ? new Date(row.timestamp).toLocaleString() : "—"}</td>
                    </tr>
                  ) : (
                    <tr key={row.case_id || index}>
                      <td>{row.case_id}</td>
                      <td>{row.transaction_id || "—"}</td>
                      <td>{row.severity || "—"}</td>
                      <td><span className="reports-status">{row.status || "—"}</span></td>
                      <td>{evidence.merchant || "—"}</td>
                      <td>{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="reports-footnote">Reports are generated from the current analyst-visible records returned by the DT-UPI backend.</p>
    </main>
  );
}
