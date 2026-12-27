import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ShieldCheck, ClipboardCheck, RefreshCw, Search,
  Download, Eye, EyeOff, RotateCcw, Clock3, UserRound,
  Database, FileText, ChevronRight, X, AlertCircle
} from "lucide-react";
import "./AuditCompliance.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Request failed (${response.status})`);
  }
  return data;
}

const dateText = value => value ? new Date(value).toLocaleString() : "—";
const detailsText = value => {
  if (value == null) return "";
  return typeof value === "string" ? value : JSON.stringify(value);
};
const csvCell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;


const humanize = value => String(value ?? "—")
  .replace(/_/g, " ")
  .replace(/\b\w/g, c => c.toUpperCase());

const snapshotObject = value => {
  if (value == null) return {};
  if (typeof value === "string") {
    try { return JSON.parse(value); }
    catch { return { summary: value }; }
  }
  return typeof value === "object" && !Array.isArray(value)
    ? value : { value };
};

const displayValue = value => {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(displayValue).join(", ");
  if (typeof value === "object") return "Structured information";
  return String(value);
};

function SnapshotFields({ title, snapshot, tone }) {
  const fields = Object.entries(snapshotObject(snapshot))
    .filter(([key]) => ![
      "created_at", "updated_at", "created_by", "updated_by"
    ].includes(key));

  if (!fields.length) return null;

  return (
    <div className={`audit-snapshot-side ${tone || ""}`}>
      <h4>{title}</h4>
      <dl>
        {fields.map(([key, value]) => (
          <div key={key}>
            <dt>{humanize(key)}</dt>
            <dd>{displayValue(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function AuditCompliance() {
  const [logs, setLogs] = useState([]);
  const [hidden, setHidden] = useState([]);
  const [history, setHistory] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [showHidden, setShowHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      api("/audit-logs?limit=500"),
      api("/risk-rules/custom/history?limit=100"),
      api("/compliance/reviews"),
      api("/audit-logs/hidden?limit=200")
    ]);
    const failures = [];
    if (results[0].status === "fulfilled") setLogs(results[0].value);
    else failures.push("Audit logs: " + results[0].reason.message);
    if (results[1].status === "fulfilled") setHistory(results[1].value.history || []);
    else failures.push("Risk history: " + results[1].reason.message);
    if (results[2].status === "fulfilled") setReviews(results[2].value.reviews || []);
    else failures.push("Compliance reviews: " + results[2].reason.message);
    if (results[3].status === "fulfilled") setHidden(results[3].value);
    else failures.push("Hidden events: " + results[3].reason.message);
    if (failures.length) setError(failures.join(" · "));
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const actions = useMemo(
    () => [...new Set(logs.map(item => item.action).filter(Boolean))].sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return logs.filter(item => {
      const matchesAction = action === "ALL" || item.action === action;
      const searchable = [
        item.id, item.user_name, item.user_role, item.action,
        item.resource_type, item.resource_id, item.ip_address,
        detailsText(item.details)
      ].join(" ").toLowerCase();
      return matchesAction && searchable.includes(q);
    });
  }, [logs, query, action]);

  const reviewedCount = reviews.filter(item => item.status === "REVIEWED").length;
  const completion = reviews.length ? Math.round(reviewedCount / reviews.length * 100) : 0;
  const actors = new Set(logs.map(item => item.user_id ?? item.user_name).filter(Boolean)).size;

  async function changeReview(item, status) {
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await api(`/compliance/reviews/${encodeURIComponent(item.review_key)}`, {
        method: "PATCH",
        body: JSON.stringify({ status, notes: item.notes || "" })
      });
      setReviews(old => old.map(row => row.review_key === item.review_key ? result.review : row));
      setNotice("Checklist status saved to the database.");
      const fresh = await api("/audit-logs?limit=500");
      setLogs(fresh);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function hideLog(item) {
    if (!window.confirm("Hide this audit event from the active list? The original record is retained.")) return;
    setBusy(true);
    try {
      await api(`/audit-logs/${item.id}`, { method: "DELETE" });
      setSelected(null); setNotice("Audit event hidden; original record retained.");
      await refresh();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function restoreLog(item) {
    setBusy(true);
    try {
      await api(`/audit-logs/${item.id}/restore`, { method: "POST" });
      setNotice("Audit event restored."); await refresh();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function exportCsv() {
    const columns = ["id","user_name","user_role","action","resource_type","resource_id","ip_address","created_at","details"];
    const rows = [columns, ...filtered.map(row => columns.map(key => key === "details" ? detailsText(row[key]) : row[key]))];
    const csv = rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "dt-upi-audit-events.csv"; link.click();
    URL.revokeObjectURL(url);
  }

  const nextStatus = status => status === "PENDING" ? "IN_REVIEW" : status === "IN_REVIEW" ? "REVIEWED" : "PENDING";

  return (
    <main className="audit-page">
      <header className="audit-hero">
        <div>
          <div className="audit-eyebrow"><ShieldCheck size={15}/> GOVERNANCE / CONTROL CENTER</div>
          <h1>Audit &amp; Compliance</h1>
          <p>Operational visibility across recorded system events, risk-rule changes and internal reviews.</p>
        </div>
        <button className="audit-button audit-button-light" onClick={refresh} disabled={loading}>
          <RefreshCw size={16}/> {loading ? "Refreshing…" : "Refresh data"}
        </button>
      </header>

      {error && <div className="audit-alert"><AlertCircle size={17}/><span>{error}</span></div>}
      {notice && <div className="audit-notice">{notice}</div>}

      <section className="audit-metrics">
        <article><span><Activity/></span><small>Recorded events</small><strong>{logs.length}</strong><em>Audit log records</em></article>
        <article><span><UserRound/></span><small>Distinct actors</small><strong>{actors}</strong><em>Users in event history</em></article>
        <article><span><Database/></span><small>Risk rule changes</small><strong>{history.length}</strong><em>Recorded rule history</em></article>
        <article><span><ClipboardCheck/></span><small>Review completion</small><strong>{completion}%</strong><em>{reviewedCount} of {reviews.length} reviewed</em></article>
      </section>

      <section className="audit-panel">
        <div className="audit-section-head">
          <div><div className="audit-eyebrow">EVENT INTELLIGENCE</div><h2>Audit event explorer</h2><p>Live records retrieved from the backend audit API.</p></div>
          <button className="audit-button" onClick={exportCsv} disabled={!filtered.length}><Download size={16}/> Export CSV</button>
        </div>
        <div className="audit-toolbar">
          <label className="audit-search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search actor, event, resource, IP…"/></label>
          <select value={action} onChange={e => setAction(e.target.value)}><option value="ALL">All event types</option>{actions.map(a => <option key={a}>{a}</option>)}</select>
        </div>
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead><tr><th>Event</th><th>Actor</th><th>Resource</th><th>Recorded at</th><th></th></tr></thead>
            <tbody>
              {filtered.map(item => <tr key={item.id}>
                <td><b>{item.action}</b><small>#{item.id} · {item.user_role || "Unknown role"}</small></td>
                <td>{item.user_name || "System"}<small>{item.ip_address || "IP not recorded"}</small></td>
                <td>{item.resource_type || "—"}<small>{item.resource_id || "No resource ID"}</small></td>
                <td>{dateText(item.created_at)}</td>
                <td><button className="audit-icon-button" title="View event" onClick={() => setSelected(item)}><Eye size={17}/></button></td>
              </tr>)}
              {!filtered.length && <tr><td colSpan="5" className="audit-empty">{loading ? "Loading records…" : "No matching audit events."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="audit-footnote">Showing up to 500 active audit records. Event coverage depends on backend audit instrumentation.</div>
      </section>

      <section className="audit-panel">
        <div className="audit-section-head">
          <div><div className="audit-eyebrow">INTERNAL GOVERNANCE</div><h2>Compliance review checklist</h2><p>Review status is stored persistently in SQLite and attributed to the reviewing administrator.</p></div>
          <div className="audit-progress"><strong>{completion}%</strong><span>complete</span></div>
        </div>
        <div className="audit-progress-track"><span style={{width: `${completion}%`}}/></div>
        <div className="audit-review-list">
          {reviews.map(item => <article className="audit-review" key={item.review_key}>
            <div className="audit-review-icon"><ClipboardCheck size={19}/></div>
            <div className="audit-review-copy"><b>{item.title}</b><p>{item.description}</p>{item.notes && <small>Note: {item.notes}</small>}{item.reviewed_at && <small>Reviewed by {item.reviewed_by_name || "Admin"} · {dateText(item.reviewed_at)}</small>}</div>
            <div className="audit-review-actions">
              <span className={`audit-status ${item.status?.toLowerCase()}`}>{(item.status || "PENDING").replace("_"," ")}</span>
              <button className="audit-button" disabled={busy} onClick={() => changeReview(item, nextStatus(item.status))}>Advance status <ChevronRight size={15}/></button>
            </div>
          </article>)}
          {!reviews.length && <div className="audit-empty">No compliance review records returned. Check the compliance API.</div>}
        </div>
      </section>

      <section className="audit-panel">
        <div className="audit-section-head">
          <div><div className="audit-eyebrow">POLICY TRACEABILITY</div><h2>Risk rule history</h2><p>Change history returned by the risk-rule history API.</p></div>
          <span className="audit-count">{history.length} records</span>
        </div>
        <div className="audit-history-list">
          {history.map((item, index) => {
            const snapshot = snapshotObject(item.snapshot);
            const before = snapshot.before;
            const after = snapshot.after;
            const primary = snapshotObject(after || before || snapshot);
            const ruleName = primary.name || snapshot.name ||
              `Risk rule #${item.rule_id ?? "—"}`;
            const eventName = humanize(item.event_type || "RULE EVENT");

            return (
              <article className="audit-history-card"
                key={`${item.rule_id}-${item.created_at}-${index}`}>
                <div className="audit-history-card-head">
                  <div className="audit-history-mark"><Database size={18}/></div>
                  <div className="audit-history-title">
                    <div className="audit-history-title-line">
                      <b>{ruleName}</b>
                      <span className={`audit-history-event ${String(item.event_type || "").toLowerCase()}`}>
                        {eventName}
                      </span>
                    </div>
                    <small>Rule #{item.rule_id ?? primary.id ?? "—"} · Actor #{item.actor_id ?? "—"}</small>
                  </div>
                  <time>{dateText(item.created_at)}</time>
                </div>

                <div className="audit-history-summary-grid">
                  <div><span>Action</span><strong>{humanize(primary.action || "Not specified")}</strong></div>
                  <div><span>Condition</span><strong>{primary.field
                    ? `${humanize(primary.field)} ${humanize(primary.operator || "")}`
                    : "Not specified"}</strong></div>
                  <div><span>Priority</span><strong>{primary.priority ?? "—"}</strong></div>
                  <div><span>Enabled</span><strong>{primary.enabled == null
                    ? "—" : primary.enabled ? "Yes" : "No"}</strong></div>
                </div>

                <details className="audit-change-details">
                  <summary>
                    {before || after
                      ? "View before & after changes"
                      : "View recorded rule details"}
                    <ChevronRight size={15}/>
                  </summary>
                  {before || after ? (
                    <div className="audit-before-after">
                      {before && <SnapshotFields title="Before change" snapshot={before}/>}
                      {after && <SnapshotFields title="After change" snapshot={after} tone="after"/>}
                    </div>
                  ) : (
                    <SnapshotFields title="Recorded details" snapshot={snapshot}/>
                  )}
                </details>
              </article>
            );
          })}
          {!history.length && <div className="audit-empty">No risk-rule history records returned.</div>}
        </div>
      </section>

      <section className="audit-panel">
        <div className="audit-section-head">
          <div><div className="audit-eyebrow">RECORD VISIBILITY</div><h2>Hidden audit events</h2><p>Hidden events are retained and can be restored by an administrator.</p></div>
          <button className="audit-button" onClick={() => setShowHidden(v => !v)}>{showHidden ? <EyeOff size={16}/> : <Eye size={16}/>} {showHidden ? "Close hidden records" : "View hidden records"}</button>
        </div>
        {showHidden && <div className="audit-history-list">
          {hidden.map(item => <article className="audit-hidden-row" key={item.id}><div><b>{item.action}</b><small>#{item.id} · {item.user_name} · {dateText(item.created_at)}</small></div><button className="audit-button" disabled={busy} onClick={() => restoreLog(item)}><RotateCcw size={15}/> Restore</button></article>)}
          {!hidden.length && <div className="audit-empty">No hidden events returned.</div>}
        </div>}
      </section>

      <div className="audit-disclaimer"><ShieldCheck size={17}/><span>This checklist is an internal governance tracker, not a legal compliance certification or independent security audit.</span></div>

      {selected && <div className="audit-modal-backdrop" onClick={() => setSelected(null)}>
        <section className="audit-modal" onClick={e => e.stopPropagation()}>
          <header><div><div className="audit-eyebrow">AUDIT RECORD #{selected.id}</div><h2>Event details</h2></div><button className="audit-icon-button" onClick={() => setSelected(null)}><X/></button></header>
          <dl>{Object.entries({
            Event: selected.action, Actor: selected.user_name, Role: selected.user_role,
            "Resource type": selected.resource_type, "Resource ID": selected.resource_id,
            "IP address": selected.ip_address, "Recorded at": dateText(selected.created_at)
          }).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value || "—"}</dd></div>)}</dl>
          <h3>Event details payload</h3><pre>{JSON.stringify(selected.details ?? {}, null, 2)}</pre>
          <button className="audit-button audit-danger" disabled={busy} onClick={() => hideLog(selected)}><EyeOff size={16}/> Hide event</button>
        </section>
      </div>}
    </main>
  );
}
