import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertOctagon, AlertTriangle, ArrowDownUp, ArrowRight,
  BrainCircuit, CheckCircle2, Clock3, FileSearch, Filter, RefreshCw,
  Search, ShieldAlert, ShieldCheck, Siren, X, ExternalLink,
  CircleDot, Database, Zap
} from "lucide-react";
import "./AlertTriageCentre.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

function asNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function formatAmount(value) {
  const n = asNumber(value);
  return n === null ? "—" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return "Timestamp unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function getFeatures(tx, evidence) {
  const candidates = [
    evidence?.top_features,
    evidence?.explanation?.top_features,
    tx?.explanation?.top_features,
    tx?.explanation?.features
  ];
  return candidates.find(Array.isArray) || [];
}

function buildAlerts(transactions, cases) {
  const caseByTransaction = new Map(
    cases.map((item) => [String(item.transaction_id), item])
  );

  return transactions
    .filter((tx) => ["REVIEW", "BLOCK"].includes(String(tx.decision || "").toUpperCase()))
    .map((tx) => {
      const decision = String(tx.decision).toUpperCase();
      const investigation = caseByTransaction.get(String(tx.transaction_id)) || null;
      const evidence = investigation?.evidence || {};
      const risk = asNumber(tx.risk_percentage) ?? asNumber(evidence.risk_percentage);
      return {
        ...tx,
        decision,
        risk,
        investigation,
        evidence,
        features: getFeatures(tx, evidence),
        alertKey: String(tx.transaction_id)
      };
    })
    .sort((a, b) => {
      const decisionOrder = (a.decision === "BLOCK" ? 0 : 1) - (b.decision === "BLOCK" ? 0 : 1);
      if (decisionOrder) return decisionOrder;
      const riskOrder = (b.risk ?? -1) - (a.risk ?? -1);
      if (riskOrder) return riskOrder;
      return new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime();
    });
}

export default function AlertTriageCentre() {
  const [transactions, setTransactions] = useState([]);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [decisionFilter, setDecisionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const [transactionResponse, caseResponse] = await Promise.all([
        fetch(`${API}/transactions`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        }),
        fetch(`${API}/investigations`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        })
      ]);

      if (transactionResponse.status === 401 || caseResponse.status === 401) {
        throw new Error("Your session has expired. Please sign in again.");
      }
      if (!transactionResponse.ok) throw new Error("Could not load saved UPI transactions.");
      if (!caseResponse.ok) throw new Error("Could not load investigation evidence.");

      const [transactionData, caseData] = await Promise.all([
        transactionResponse.json(),
        caseResponse.json()
      ]);

      if (!Array.isArray(transactionData) || !Array.isArray(caseData)) {
        throw new Error("The API returned an unexpected data format.");
      }

      setTransactions(transactionData);
      setCases(caseData);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || "Unable to connect to the DT-UPI backend.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const alerts = useMemo(
    () => buildAlerts(transactions, cases),
    [transactions, cases]
  );

  const filteredAlerts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return alerts.filter((alert) => {
      const matchesSearch = !term || [
        alert.transaction_id, alert.merchant, alert.sender_account_id,
        alert.receiver_merchant_id, alert.model
      ].some((value) => String(value || "").toLowerCase().includes(term));

      const matchesDecision = decisionFilter === "ALL" || alert.decision === decisionFilter;
      const caseStatus = alert.investigation?.status || "NO CASE";
      const matchesStatus = statusFilter === "ALL" || caseStatus === statusFilter;
      return matchesSearch && matchesDecision && matchesStatus;
    });
  }, [alerts, search, decisionFilter, statusFilter]);

  const selected = filteredAlerts.find((item) => item.alertKey === selectedId)
    || alerts.find((item) => item.alertKey === selectedId)
    || null;

  useEffect(() => {
    if (selectedId && !alerts.some((item) => item.alertKey === selectedId)) {
      setSelectedId("");
    }
  }, [alerts, selectedId]);

  const blockedCount = alerts.filter((item) => item.decision === "BLOCK").length;
  const reviewCount = alerts.filter((item) => item.decision === "REVIEW").length;
  const openCount = alerts.filter((item) =>
    !item.investigation || item.investigation.status === "OPEN"
  ).length;
  const linkedCount = alerts.filter((item) => item.investigation).length;

  const openInvestigationWorkspace = () => {
    if (!selected?.investigation?.case_id) return;
    window.dispatchEvent(new CustomEvent("dtupi:navigate", {
      detail: {
        page: "Investigations",
        caseId: selected.investigation.case_id
      }
    }));
  };

  return (
    <section className="triage-page">
      <header className="triage-header">
        <div className="triage-heading">
          <div className="triage-eyebrow"><Siren size={15} /> FRAUD INTELLIGENCE / LIVE QUEUE</div>
          <h1>Alert Triage Centre</h1>
          <p>Monitor saved UPI risk decisions, inspect model evidence and continue case investigations.</p>
          <div className="triage-source"><span /> Connected to DT-UPI transaction and investigation records</div>
        </div>
        <button className="triage-refresh" onClick={() => loadData(true)} disabled={loading || refreshing}>
          <RefreshCw size={16} className={refreshing ? "triage-spin" : ""} />
          {refreshing ? "Refreshing…" : "Refresh data"}
        </button>
      </header>

      <div className="triage-metrics">
        <article className="triage-metric">
          <span className="triage-metric-icon violet"><Database size={19} /></span>
          <div><small>QUALIFYING ALERTS</small><strong>{loading ? "—" : alerts.length}</strong><span>Saved REVIEW / BLOCK decisions</span></div>
        </article>
        <article className="triage-metric">
          <span className="triage-metric-icon red"><ShieldAlert size={19} /></span>
          <div><small>BLOCK DECISIONS</small><strong>{loading ? "—" : blockedCount}</strong><span>Model or policy block outcomes</span></div>
        </article>
        <article className="triage-metric">
          <span className="triage-metric-icon amber"><AlertTriangle size={19} /></span>
          <div><small>REVIEW DECISIONS</small><strong>{loading ? "—" : reviewCount}</strong><span>Require analyst assessment</span></div>
        </article>
        <article className="triage-metric">
          <span className="triage-metric-icon blue"><FileSearch size={19} /></span>
          <div><small>OPEN / UNLINKED</small><strong>{loading ? "—" : openCount}</strong><span>{linkedCount} linked investigation cases</span></div>
        </article>
      </div>

      <div className="triage-main">
        <div className="triage-queue">
          <div className="triage-queue-head">
            <div>
              <div className="triage-section-kicker"><Zap size={14} /> PRIORITISED EVENT STREAM</div>
              <h2>Risk alerts <span>{filteredAlerts.length}</span></h2>
            </div>
            <div className="triage-sort-label"><ArrowDownUp size={14} /> BLOCK → highest risk → newest</div>
          </div>

          <div className="triage-toolbar">
            <label className="triage-search">
              <Search size={17} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search transaction, merchant or account…" />
              {search && <button onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}
            </label>
            <label className="triage-select-wrap">
              <Filter size={15} />
              <select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)}>
                <option value="ALL">All decisions</option>
                <option value="BLOCK">BLOCK</option>
                <option value="REVIEW">REVIEW</option>
              </select>
            </label>
            <label className="triage-select-wrap">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All case statuses</option>
                <option value="OPEN">Open</option>
                <option value="UNDER REVIEW">Under review</option>
                <option value="CLOSED">Closed</option>
                <option value="NO CASE">No linked case</option>
              </select>
            </label>
          </div>

          {error && <div className="triage-error"><AlertOctagon size={18} /><span>{error}</span><button onClick={() => loadData(true)}>Retry</button></div>}

          {loading ? (
            <div className="triage-state"><RefreshCw className="triage-spin" /><strong>Loading saved risk events</strong><span>Reading authenticated transaction and investigation records…</span></div>
          ) : !error && filteredAlerts.length === 0 ? (
            <div className="triage-state">
              <ShieldCheck size={34} />
              <strong>{alerts.length ? "No alerts match these filters" : "No qualifying alerts in saved records"}</strong>
              <span>{alerts.length ? "Change your search or filters to see other events." : "Only persisted REVIEW and BLOCK transaction decisions appear here. No sample alerts are generated."}</span>
              {alerts.length > 0 && <button onClick={() => { setSearch(""); setDecisionFilter("ALL"); setStatusFilter("ALL"); }}>Clear filters</button>}
            </div>
          ) : !error && (
            <div className="triage-alert-list">
              {filteredAlerts.map((alert) => {
                const isBlock = alert.decision === "BLOCK";
                const active = selectedId === alert.alertKey;
                const status = alert.investigation?.status || "NO CASE";
                return (
                  <button key={alert.alertKey} className={`triage-alert-row ${isBlock ? "is-block" : "is-review"} ${active ? "is-selected" : ""}`} onClick={() => setSelectedId(alert.alertKey)}>
                    <span className="triage-alert-symbol">{isBlock ? <ShieldAlert size={19} /> : <AlertTriangle size={19} />}</span>
                    <span className="triage-alert-content">
                      <span className="triage-alert-topline">
                        <strong>{alert.merchant || "Unknown merchant"}</strong>
                        <span className={`triage-decision ${isBlock ? "block" : "review"}`}>{alert.decision}</span>
                      </span>
                      <span className="triage-txid">{alert.transaction_id}</span>
                      <span className="triage-alert-meta">{formatDate(alert.timestamp)} <i /> {alert.transaction_type || "UPI transaction"}</span>
                    </span>
                    <span className="triage-alert-right">
                      <strong>{alert.risk === null ? "—" : `${alert.risk.toFixed(2)}%`}</strong>
                      <small>RISK SCORE</small>
                      <span className={`triage-case-pill ${status === "CLOSED" ? "closed" : status === "UNDER REVIEW" ? "progress" : status === "NO CASE" ? "unlinked" : "open"}`}>{status}</span>
                    </span>
                    <ArrowRight className="triage-row-arrow" size={17} />
                  </button>
                );
              })}
            </div>
          )}
          <div className="triage-queue-foot">
            <span><CircleDot size={12} /> Source: authenticated DT-UPI API</span>
            <span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString("en-IN")}` : "Waiting for data"}</span>
          </div>
        </div>

        <aside className="triage-detail">
          {!selected ? (
            <div className="triage-detail-empty">
              <div><BrainCircuit size={25} /></div>
              <strong>Alert intelligence</strong>
              <p>Select an event to inspect its transaction record, investigation link and stored AI evidence.</p>
            </div>
          ) : (
            <>
              <div className="triage-detail-head">
                <div className="triage-section-kicker"><Activity size={14} /> EVENT INSPECTION</div>
                <button onClick={() => setSelectedId("")} aria-label="Close alert details"><X size={17} /></button>
              </div>
              <div className="triage-detail-title">
                <span className={`triage-decision ${selected.decision === "BLOCK" ? "block" : "review"}`}>{selected.decision} DECISION</span>
                <h2>{selected.merchant || "Unknown merchant"}</h2>
                <p>{selected.transaction_id}</p>
              </div>
              <div className="triage-risk-panel">
                <span>RECORDED RISK SCORE</span>
                <strong>{selected.risk === null ? "—" : `${selected.risk.toFixed(2)}%`}</strong>
                <small>{selected.model || selected.evidence.model || "Model not recorded"}</small>
              </div>
              <div className="triage-detail-grid">
                <div><small>TRANSACTION AMOUNT</small><strong>{formatAmount(selected.amount)}</strong></div>
                <div><small>TRANSACTION TYPE</small><strong>{selected.transaction_type || "—"}</strong></div>
                <div><small>FRAUD PROBABILITY</small><strong>{asNumber(selected.fraud_probability) === null ? "—" : `${(Number(selected.fraud_probability) * 100).toFixed(2)}%`}</strong></div>
                <div><small>CASE STATUS</small><strong>{selected.investigation?.status || "No linked case"}</strong></div>
                <div><small>EVENT TIMESTAMP</small><strong>{formatDate(selected.timestamp)}</strong></div>
                <div><small>DECISION SOURCE</small><strong>{selected.evidence.decision_source || selected.evidence.policy_decision || "Recorded model decision"}</strong></div>
              </div>

              <section className="triage-evidence">
                <h3><FileSearch size={16} /> Investigation evidence</h3>
                {selected.evidence.findings?.length ? (
                  selected.evidence.findings.map((finding, index) => <p key={index}>{finding}</p>)
                ) : selected.explanation?.summary ? (
                  <p>{selected.explanation.summary}</p>
                ) : (
                  <p className="triage-muted">No additional findings were saved for this event.</p>
                )}
              </section>

              <section className="triage-evidence">
                <h3><BrainCircuit size={16} /> SHAP feature contributions</h3>
                {selected.features.length ? selected.features.slice(0, 6).map((feature, index) => {
                  const value = asNumber(feature.shap_value);
                  const label = feature.feature || feature.name || feature.display_name || `Feature ${index + 1}`;
                  return (
                    <div className="triage-feature" key={`${label}-${index}`}>
                      <span>{label}</span>
                      <strong>{value === null ? "—" : value.toFixed(5)}</strong>
                    </div>
                  );
                }) : <p className="triage-muted">No SHAP feature contributions were stored with this alert.</p>}
                <small className="triage-evidence-note">Only persisted explanation data is shown; missing evidence is not inferred.</small>
              </section>

              <div className="triage-detail-actions">
                {selected.investigation ? (
                  <button onClick={openInvestigationWorkspace}><ExternalLink size={15} /> Open investigation workspace</button>
                ) : (
                  <span><Clock3 size={15} /> No investigation case is linked to this transaction.</span>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
      <footer className="triage-disclaimer">
        <ShieldCheck size={14} /> AI decisions are risk assessments, not proof of fraud. Review transaction evidence before taking action.
      </footer>
    </section>
  );
}
