import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Server, Database, Wifi, AlertTriangle, CheckCircle2,
  Clock, RefreshCw, Search, Filter, Globe, ShieldCheck, Terminal,
  XCircle, Cpu, Zap, Trash2, RotateCcw
} from "lucide-react";
import "./Observability.css";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function apiRequest(path, method = "GET") {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: { Accept: "application/json" }
  });

  const body = await response.text();
  let data = {};
  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    data = { detail: body };
  }

  if (!response.ok) {
    const error = new Error(
      data.detail || `Request failed (${response.status})`
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

const statusLabel = (status) => {
  const value = String(status || "UNKNOWN").toUpperCase();
  if (value === "HEALTHY" || value === "OPERATIONAL") return "Healthy";
  if (value === "DEGRADED") return "Degraded";
  if (value === "UNAVAILABLE" || value === "OFFLINE") return "Unavailable";
  return value;
};

const statusClass = (status) => {
  const value = String(status || "").toUpperCase();
  if (value === "HEALTHY" || value === "OPERATIONAL") return "healthy";
  if (value === "DEGRADED") return "degraded";
  return "unavailable";
};

function eventSeverity(log) {
  const action = `${log.action || ""} ${log.details?.message || ""}`.toUpperCase();
  if (/ERROR|FAILED|BLOCKED|DENIED|REJECTED/.test(action)) return "ERROR";
  if (/WARNING|REVIEW|SUSPICIOUS|PENDING/.test(action)) return "WARNING";
  return "INFO";
}

function formatTimestamp(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}


function renderAuditJson(value) {
  const formatted = JSON.stringify(value ?? {}, null, 2);
  const parts = formatted.split(/("(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|-?\b\d+(?:\.\d+)?\b|\b(?:true|false|null)\b)/g);

  return parts.map((part, index) => {
    let className = "";

    if (/^"(?:\\.|[^"\\])*"\s*:$/.test(part)) className = "json-key";
    else if (/^"(?:\\.|[^"\\])*"$/.test(part)) className = "json-string";
    else if (/^-?\d/.test(part)) className = "json-number";
    else if (/^(true|false|null)$/.test(part)) className = "json-boolean";

    return className
      ? <span key={index} className={className}>{part}</span>
      : part;
  });
}

export default function Observability({ currentUser }) {
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const [health, setHealth] = useState(null);
  const [logs, setLogs] = useState([]);
  const [hiddenLogs, setHiddenLogs] = useState([]);
  const [showHidden, setShowHidden] = useState(false);
  const [auditActionBusy, setAuditActionBusy] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState(null);
  const [apiLatency, setApiLatency] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [auditError, setAuditError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);

  const refreshStatus = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);

    const started = performance.now();
    const [healthResult, logsResult, hiddenResult] = await Promise.allSettled([
      apiRequest("/observability/health"),
      apiRequest("/audit-logs?limit=100"),
      isAdmin ? apiRequest("/audit-logs/hidden?limit=100") : Promise.resolve([])
    ]);
    const elapsed = Math.round(performance.now() - started);

    if (healthResult.status === "fulfilled") {
      setHealth(healthResult.value);
      setHealthError("");
      setApiLatency(elapsed);
    } else {
      setHealthError(healthResult.reason?.message || "Health check failed");
      setHealth(null);
      setApiLatency(null);
    }

    if (logsResult.status === "fulfilled") {
      setLogs(Array.isArray(logsResult.value) ? logsResult.value : []);
      setAuditError("");
    } else {
      setAuditError(logsResult.reason?.message || "Audit history unavailable");
      setLogs([]);
    }

    if (hiddenResult.status === "fulfilled") {
      setHiddenLogs(Array.isArray(hiddenResult.value) ? hiddenResult.value : []);
    } else if (isAdmin) {
      setAuditError(hiddenResult.reason?.message || "Hidden audit history unavailable");
    }

    setLastChecked(new Date());
    setRefreshCount((count) => count + 1);
    setRefreshing(false);
  }, [isAdmin]);

  useEffect(() => {
    refreshStatus();
    const interval = window.setInterval(() => refreshStatus(), 30000);
    return () => window.clearInterval(interval);
  }, [refreshStatus]);

  const services = useMemo(() => {
    const items = health?.services || {};
    return [
      { key: "api", name: "Backend API", description: "FastAPI application", icon: Server },
      { key: "database", name: "Database", description: "SQLite integrity check", icon: Database },
      { key: "model", name: "AI Risk Model", description: health?.model_name || "XGBoost inference model", icon: Cpu },
      { key: "explainability", name: "SHAP Explainability", description: "Model explanation engine", icon: Zap }
    ].map((item) => ({
      ...item,
      ...(items[item.key] || {}),
      status: items[item.key]?.status || "UNKNOWN"
    }));
  }, [health]);

  const activeLogs = showHidden && isAdmin ? hiddenLogs : logs;

  const enrichedLogs = useMemo(() => activeLogs.map((log) => ({
    ...log,
    severity: eventSeverity(log),
    message: log.action || "Audit event",
    source: log.resource_type || "Platform",
    actor: log.user_name || "System",
    timestamp: log.created_at
  })), [activeLogs]);

  const infoCount = enrichedLogs.filter((log) => log.severity === "INFO").length;
  const warningCount = enrichedLogs.filter((log) => log.severity === "WARNING").length;
  const errorCount = enrichedLogs.filter((log) => log.severity === "ERROR").length;

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return enrichedLogs.filter((log) => {
      const matchesFilter = filter === "ALL" || log.severity === filter;
      const eventDate = log.timestamp ? new Date(log.timestamp) : null;
      const fromDate = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
      const toDate = dateTo ? new Date(`${dateTo}T23:59:59.999`) : null;
      const matchesFrom = !fromDate || (eventDate && !Number.isNaN(eventDate.getTime()) && eventDate >= fromDate);
      const matchesTo = !toDate || (eventDate && !Number.isNaN(eventDate.getTime()) && eventDate <= toDate);
      const searchable = [
        log.message, log.source, log.actor, log.user_role,
        log.resource_id, log.ip_address, JSON.stringify(log.details || {})
      ].join(" ").toLowerCase();
      return matchesFilter && matchesFrom && matchesTo && searchable.includes(query);
    });
  }, [enrichedLogs, filter, search, dateFrom, dateTo]);

  const handleAuditAction = async (log, action) => {
    const isRestore = action === "restore";
    const prompt = isRestore
      ? `Restore audit event #${log.id}? It will return to normal audit history.`
      : `Hide audit event #${log.id}? The original record will be retained and can be restored by an administrator.`;

    if (!window.confirm(prompt)) return;

    setAuditActionBusy(`${action}-${log.id}`);
    setAuditError("");

    try {
      await apiRequest(
        isRestore ? `/audit-logs/${log.id}/restore` : `/audit-logs/${log.id}`,
        isRestore ? "POST" : "DELETE"
      );
      setExpandedId(null);
      await refreshStatus(true);
    } catch (error) {
      setAuditError(error.message || "Audit event action failed.");
    } finally {
      setAuditActionBusy(null);
    }
  };

  const dateRangeError = dateFrom && dateTo && dateFrom > dateTo
    ? "Invalid date range: From date must be on or before To date."
    : "";

  const overall = health?.status || "UNKNOWN";
  const db = health?.services?.database;
  const model = health?.services?.model;
  const shap = health?.services?.explainability;

  const clearSearch = () => {
    setSearch("");
    setFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setExpandedId(null);
  };

  const exportAuditCsv = () => {
    const columns = ["id", "created_at", "action", "user_name", "user_role", "resource_type", "resource_id", "ip_address", "details"];
    const escapeCsv = (value) => {
      const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };
    const rows = [columns.join(","), ...filteredLogs.map((log) => columns.map((key) => escapeCsv(log[key])).join(","))];
    const blob = new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dt-upi-audit-events-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="observability-page">
      <header className="observability-header">
        <div>
          <span className="observability-tag">UPI TWIN / PLATFORM MONITORING</span>
          <h1>System Observability</h1>
          <p>Live diagnostics, infrastructure health and security audit activity.</p>
        </div>
        <button className="observe-refresh" onClick={() => refreshStatus(true)} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "observe-spin" : ""} />
          {refreshing ? "Checking..." : "Refresh diagnostics"}
        </button>
      </header>

      <div className={`observe-notice ${healthError ? "notice-error" : ""}`}>
        <div className="observe-notice-icon">
          {healthError ? <AlertTriangle size={22} /> : <ShieldCheck size={22} />}
        </div>
        <div>
          <strong>{healthError ? "Health diagnostics unavailable" : `System status: ${statusLabel(overall)}`}</strong>
          <p>
            {healthError
              ? healthError
              : "Results are retrieved from your authenticated DT-UPI backend. External bank and payment network uptime is not monitored here."}
          </p>
        </div>
        <span className={`observe-live-pill ${healthError ? "offline" : statusClass(overall)}`}>
          <span />{healthError ? "API ISSUE" : "LIVE CHECK"}
        </span>
      </div>

      <section className="observe-stats">
        <article className="observe-card">
          <div className="observe-card-top"><span>Overall platform</span><Activity size={21} /></div>
          <h2 className={statusClass(overall)}>{statusLabel(overall)}</h2>
          <small>Backend diagnostic result</small>
        </article>
        <article className="observe-card">
          <div className="observe-card-top"><span>Diagnostic requests duration</span><Globe size={21} /></div>
          <h2>{apiLatency == null ? "—" : `${apiLatency} ms`}</h2>
          <small>Browser request duration</small>
        </article>
        <article className="observe-card">
          <div className="observe-card-top"><span>Database integrity</span><Database size={21} /></div>
          <h2 className={statusClass(db?.status)}>{statusLabel(db?.status)}</h2>
          <small>{db?.latency_ms != null ? `${db.latency_ms} ms diagnostic` : "Awaiting database check"}</small>
        </article>
        <article className="observe-card">
          <div className="observe-card-top"><span>AI model</span><Cpu size={21} /></div>
          <h2 className={statusClass(model?.status)}>{statusLabel(model?.status)}</h2>
          <small>{health?.model_name || "Model status"}</small>
        </article>
      </section>

      <section className="observe-panel">
        <div className="observe-panel-heading">
          <div>
            <span className="observe-section-tag">INFRASTRUCTURE</span>
            <h2>Service Health</h2>
            <p>Live status returned by the backend diagnostic endpoint.</p>
          </div>
          <span className="observe-live-pill"><span />BACKEND DATA</span>
        </div>

        <div className="service-table">
          <div className="service-row service-heading">
            <span>Service component</span><span>Status</span><span>Diagnostic</span>
          </div>
          {services.map((service) => {
            const Icon = service.icon;
            return (
              <div className="service-row" key={service.key}>
                <div className="service-name">
                  <div className="service-icon"><Icon size={18} /></div>
                  <div><strong>{service.name}</strong><small>{service.description}</small></div>
                </div>
                <span className={`service-status service-${statusClass(service.status)}`}>
                  <span />{statusLabel(service.status)}
                </span>
                <strong className="service-latency">
                  {service.latency_ms != null ? `${service.latency_ms} ms` : service.message || "—"}
                </strong>
              </div>
            );
          })}
        </div>
        {healthError && <p className="observe-inline-error">{healthError}</p>}
      </section>

      <section className="observe-log-summary">
        <div className="log-summary-card"><CheckCircle2 size={20} /><div><strong>{infoCount}</strong><span>Loaded info events</span></div></div>
        <div className="log-summary-card warning-summary"><AlertTriangle size={20} /><div><strong>{warningCount}</strong><span>Loaded warnings</span></div></div>
        <div className="log-summary-card error-summary"><XCircle size={20} /><div><strong>{errorCount}</strong><span>Loaded errors</span></div></div>
      </section>

      <section className="observe-panel observe-logs">
        <div className="observe-panel-heading">
          <div>
            <span className="observe-section-tag">SECURITY & ACTIVITY</span>
            <h2>{showHidden && isAdmin ? "Hidden Audit Events" : "Audit Event History"}</h2>
            <p>{showHidden && isAdmin
              ? "Previously hidden records retained for administrator recovery."
              : "Persistent records retrieved from the backend audit database."}</p>
          </div>
          <Terminal size={22} />
        </div>

        <div className="observe-log-toolbar">
          <div className="observe-search">
            <Search size={17} />
            <input placeholder="Search action, user, resource or details..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="observe-filter">
            <Filter size={16} />
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="ALL">All events</option>
              <option value="INFO">Info</option>
              <option value="WARNING">Warning</option>
              <option value="ERROR">Error</option>
            </select>
          </div>
          <label className="observe-date-filter">From <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} /></label>
          <label className="observe-date-filter">To <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} /></label>
          <button className="observe-export" onClick={exportAuditCsv} disabled={filteredLogs.length === 0}>Export CSV</button>
          {isAdmin && (
            <button
              type="button"
              className="observe-clear"
              onClick={() => {
                setShowHidden((value) => !value);
                setExpandedId(null);
              }}
            >
              {showHidden ? "Show active events" : "Show hidden events"}
            </button>
          )}
          <button className="observe-clear" onClick={clearSearch}>Reset</button>
        </div>

        {dateRangeError && <div className="observe-inline-error" role="alert">{dateRangeError}</div>}
        {auditError && <div className="observe-inline-error" role="alert">{auditError}</div>}

        <div className="observe-log-list">
          <div className="observe-log-heading">
            <span>Timestamp</span><span>Category</span><span>Action / Resource</span><span>User</span>
          </div>
          {filteredLogs.length === 0 ? (
            <div className="observe-empty">
              <Search size={25} />
              <strong>{auditError ? "Audit history could not be loaded" : "No matching audit events"}</strong>
              <p>{auditError || "No records match your current search or category filter."}</p>
            </div>
          ) : filteredLogs.map((log) => (
            <div className="observe-audit-item" key={log.id}>
              <button
                type="button"
                className="observe-log-row observe-log-expand"
                aria-expanded={expandedId === log.id}
                onClick={() => setExpandedId((current) => current === log.id ? null : log.id)}
              >
                <span className="log-time">{formatTimestamp(log.timestamp)}</span>
                <span className={`log-level log-${log.severity.toLowerCase()}`}>{log.severity}</span>
                <span className="log-message">
                  <strong>{log.message}</strong>
                  <small>{log.source}{log.resource_id ? ` · ${log.resource_id}` : ""}</small>
                </span>
                <span className="log-source">{log.actor}{log.user_role ? ` · ${log.user_role}` : ""}</span>
              </button>
              {expandedId === log.id && (
                <div className="observe-audit-details">
                  <div><span>Event ID</span><strong>{log.id ?? "—"}</strong></div>
                  <div><span>User</span><strong>{log.user_name || "System"}</strong></div>
                  <div><span>Role</span><strong>{log.user_role || "—"}</strong></div>
                  <div><span>IP address</span><strong>{log.ip_address || "Not recorded"}</strong></div>
                  <div><span>Resource type</span><strong>{log.resource_type || "—"}</strong></div>
                  <div><span>Resource ID</span><strong>{log.resource_id || "—"}</strong></div>
                  <div className="observe-detail-wide"><span>Additional details</span><pre className="observe-json-viewer">{renderAuditJson(log.details || {})}</pre></div>
                  {isAdmin && (
                    <div className="observe-audit-actions">
                      {showHidden ? (
                        <button
                          type="button"
                          className="observe-restore-event"
                          disabled={auditActionBusy !== null}
                          onClick={() => handleAuditAction(log, "restore")}
                        >
                          <RotateCcw size={15} />
                          {auditActionBusy === `restore-${log.id}` ? "Restoring..." : "Restore event"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="observe-hide-event"
                          disabled={auditActionBusy !== null || log.action === "AUDIT_LOG_HIDDEN" || log.action === "AUDIT_LOG_RESTORED"}
                          onClick={() => handleAuditAction(log, "hide")}
                        >
                          <Trash2 size={15} />
                          {auditActionBusy === `hide-${log.id}` ? "Hiding..." : "Hide event"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="observe-log-footer">
          <span>{filteredLogs.length} of {activeLogs.length} loaded records displayed</span>
          <span>Last checked: {lastChecked ? lastChecked.toLocaleTimeString() : "Not yet checked"}</span>
        </div>
      </section>

      <section className="observe-bottom-grid">
        <div className="observe-panel observe-mini-panel">
          <div className="observe-panel-heading">
            <div><span className="observe-section-tag">RUNTIME</span><h2>Runtime Overview</h2></div>
            <Activity size={21} />
          </div>
          {[
            ["Frontend", "Running", "healthy"],
            ["Backend API", healthError ? "Unavailable" : statusLabel(health?.services?.api?.status), healthError ? "unavailable" : statusClass(health?.services?.api?.status)],
            ["Database", statusLabel(db?.status), statusClass(db?.status)],
            ["SHAP engine", statusLabel(shap?.status), statusClass(shap?.status)]
          ].map(([name, value, state]) => (
            <div className="observe-runtime-row" key={name}><span>{name}</span><strong className={state}>{value}</strong></div>
          ))}
        </div>

        <div className="observe-panel observe-mini-panel">
          <div className="observe-panel-heading">
            <div><span className="observe-section-tag">MONITORING SCOPE</span><h2>Diagnostic Coverage</h2></div>
            <ShieldCheck size={21} />
          </div>
          <div className="observe-capability"><CheckCircle2 size={17} /><span>API health endpoint</span><strong>Live</strong></div>
          <div className="observe-capability"><CheckCircle2 size={17} /><span>SQLite integrity check</span><strong>Live</strong></div>
          <div className="observe-capability"><CheckCircle2 size={17} /><span>Model and SHAP availability</span><strong>Live</strong></div>
          <div className="observe-capability"><CheckCircle2 size={17} /><span>Persistent audit history</span><strong>Live</strong></div>
          <div className="observe-capability pending"><Wifi size={17} /><span>External payment network</span><strong>Not configured</strong></div>
        </div>
      </section>

      <div className="observe-note">
        <Clock size={17} />
        <span>Automatic refresh every 30 seconds · {refreshCount} diagnostic refreshes this session · Backend timestamp: {health?.timestamp ? formatTimestamp(health.timestamp) : "Unavailable"}</span>
      </div>
    </div>
  );
}
