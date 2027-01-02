import { API_BASE as API_URL } from "../config/api.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, RefreshCw, Search, ShieldCheck, Clock3 } from "lucide-react";
import "./AuditLog.css";



function getReadableDetails(details) {
  if (details === null || details === undefined || details === "") return [];

  let parsed = details;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [{ label: "Details", value: parsed }];
    }
  }

  if (Array.isArray(parsed)) {
    return parsed.map((value, index) => ({
      label: `Item ${index + 1}`,
      value: typeof value === "object" && value !== null
        ? JSON.stringify(value)
        : String(value)
    }));
  }

  if (typeof parsed !== "object") {
    return [{ label: "Details", value: String(parsed) }];
  }

  return Object.entries(parsed).map(([key, value]) => ({
    label: key
      .replace(/([A-Z])/g, " $1")
      .replace(/[_-]+/g, " ")
      .replace(/^./, char => char.toUpperCase()),
    value: value === null || value === undefined
      ? "—"
      : typeof value === "boolean"
        ? (value ? "Yes" : "No")
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value)
  }));
}

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/audit-logs?limit=500`, {
        credentials: "include",
      });
      if (response.status === 401 || response.status === 403) {
        throw new Error("Access denied. Sign in with an Admin or Fraud Analyst account.");
      }
      if (!response.ok) throw new Error(`Could not load audit logs (${response.status}).`);
      const data = await response.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const actions = useMemo(
    () => [...new Set(logs.map((log) => log.action).filter(Boolean))].sort(),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesAction = actionFilter === "ALL" || log.action === actionFilter;
      const text = [
        log.user_name, log.user_role, log.action, log.resource_type,
        log.resource_id, typeof log.details === "string"
          ? log.details : JSON.stringify(log.details || {})
      ].join(" ").toLowerCase();
      return matchesAction && (!term || text.includes(term));
    });
  }, [logs, search, actionFilter]);

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  };

  return (
    <main className="audit-page">
      <header className="audit-header">
        <div>
          <div className="audit-eyebrow"><ShieldCheck size={15} /> SECURITY & COMPLIANCE</div>
          <h1>Audit Log</h1>
          <p>Track recorded actions across the DT-UPI platform.</p>
        </div>
        <button className="audit-refresh" onClick={loadLogs} disabled={loading}>
          <RefreshCw size={16} className={loading ? "audit-spin" : ""} />
          Refresh
        </button>
      </header>

      <section className="audit-summary">
        <article className="audit-stat">
          <span className="audit-stat-icon"><Activity size={19} /></span>
          <div><small>Total recorded events</small><strong>{logs.length}</strong></div>
        </article>
        <article className="audit-stat">
          <span className="audit-stat-icon"><ShieldCheck size={19} /></span>
          <div><small>Event types</small><strong>{actions.length}</strong></div>
        </article>
        <article className="audit-stat">
          <span className="audit-stat-icon"><Clock3 size={19} /></span>
          <div><small>Showing events</small><strong>{filteredLogs.length}</strong></div>
        </article>
      </section>

      <section className="audit-panel">
        <div className="audit-panel-heading">
          <div><h2>Activity History</h2><p>Events retrieved from the backend audit log.</p></div>
          <div className="audit-filters">
            <label className="audit-search">
              <Search size={16} />
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search activity..." />
            </label>
            <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
              <option value="ALL">All event types</option>
              {actions.map((action) => <option key={action} value={action}>{action}</option>)}
            </select>
          </div>
        </div>

        {error ? <div className="audit-message audit-error">{error}</div> :
          loading ? <div className="audit-message">Loading audit history...</div> :
          filteredLogs.length === 0 ? <div className="audit-message">No recorded events found.</div> :
          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead><tr>
                <th>USER</th><th>ROLE</th><th>ACTION</th>
                <th>RESOURCE</th><th>DETAILS</th><th>DATE & TIME</th>
              </tr></thead>
              <tbody>
                {filteredLogs.map((log, index) => (
                  <tr key={log.id ?? index}>
                    <td>{log.user_name || "Unknown"}</td>
                    <td><span className="audit-role">{log.user_role || "—"}</span></td>
                    <td><span className="audit-action">{log.action || "—"}</span></td>
                    <td>{[log.resource_type, log.resource_id].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="audit-details">
                      {(() => {
                        const details = getReadableDetails(log.details);
                        return details.length ? (
                          <div className="audit-details-list">
                            {details.map((item, detailIndex) => (
                              <div className="audit-detail-item" key={`${item.label}-${detailIndex}`}>
                                <span className="audit-detail-label">{item.label}</span>
                                <span className="audit-detail-value">{item.value}</span>
                              </div>
                            ))}
                          </div>
                        ) : "—";
                      })()}
                    </td>
                    <td>{formatDate(log.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </section>
    </main>
  );
}
