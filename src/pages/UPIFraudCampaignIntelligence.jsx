import { useCallback, useEffect, useState } from "react";
import {
  Activity, AlertTriangle, Clock3, Database, Radar,
  RefreshCw, ShieldAlert, ShieldCheck, Users, Store, Building2
} from "lucide-react";
import "./UPIFraudCampaignIntelligence.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

const number = value => Number(value || 0).toLocaleString("en-IN");

function Metric({ icon: Icon, label, value, detail, tone }) {
  return (
    <article className="fc-metric">
      <div className={`fc-metric-icon ${tone}`}><Icon size={20} /></div>
      <div className="fc-metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function formatTime(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN");
}

export default function UPIFraudCampaignIntelligence() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [expandedWindow, setExpandedWindow] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");
    try {
      const response = await fetch(`${API}/fraud-campaigns`, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(
          response.status === 403
            ? "Your account does not have permission to access Campaign Intelligence."
            : `Campaign Intelligence API failed (${response.status}).`
        );
      }

      const result = await response.json();

      if (
        !result ||
        !result.summary ||
        !Array.isArray(result.campaigns) ||
        !Array.isArray(result.activity_windows)
      ) {
        throw new Error("The backend returned an unexpected campaign data format.");
      }

      setData(result);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || "Unable to load campaign intelligence.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = data?.summary || {};

  if (loading) {
    return (
      <main className="fc-page">
        <div className="fc-state"><RefreshCw className="fc-spin" size={25} />
          <strong>Loading campaign intelligence...</strong>
          <span>Reading persisted transaction evidence</span>
        </div>
      </main>
    );
  }

  return (
    <main className="fc-page">
      <header className="fc-header">
        <div>
          <div className="fc-eyebrow"><Radar size={14} /> FRAUD ANALYST TOOL</div>
          <h1>UPI Fraud Campaign Intelligence</h1>
          <p>Identify potentially coordinated suspicious activity using transaction-level evidence.</p>
        </div>
        <button className="fc-refresh" onClick={() => loadData(true)} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "fc-spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh data"}
        </button>
      </header>

      {error && (
        <div className="fc-error">
          <AlertTriangle size={19} />
          <div><strong>Unable to load intelligence</strong><span>{error}</span></div>
          <button onClick={() => loadData(true)}>Retry</button>
        </div>
      )}

      {data && (
        <>
          <section className="fc-metrics">
            <Metric icon={Activity} label="Flagged transactions"
              value={number(summary.suspicious_transactions)}
              detail="Persisted REVIEW and BLOCK records" tone="blue" />
            <Metric icon={Store} label="Default merchant concentration"
              value={`${number(summary.default_merchant_percentage)}%`}
              detail={`${number(summary.default_merchant_transactions)} records · MER-001`}
              tone="orange" />
            <Metric icon={Clock3} label="Activity windows"
              value={number(summary.activity_windows)}
              detail="Five-minute non-default merchant windows" tone="purple" />
            <Metric icon={ShieldCheck} label="Potential campaigns"
              value={number(summary.potential_campaigns)}
              detail="Must satisfy all evidence thresholds" tone="green" />
          </section>

          <section className="fc-assessment">
            <div className="fc-assessment-icon"><ShieldAlert size={22} /></div>
            <div className="fc-assessment-copy">
              <span>CAMPAIGN ASSESSMENT</span>
              <h2>{summary.potential_campaigns > 0
                ? "Potential coordinated activity requires review"
                : "No defensible coordinated campaign detected"}</h2>
              <p>
                {summary.potential_campaigns > 0
                  ? "Candidate groups meet the configured evidence thresholds. Analyst review is required."
                  : "Current non-default activity windows do not meet all configured coordination thresholds. This does not prove that fraud is absent."}
              </p>
            </div>
            <span className={`fc-status ${summary.potential_campaigns > 0 ? "attention" : "clear"}`}>
              {summary.potential_campaigns > 0 ? "REVIEW REQUIRED" : "NO QUALIFIED CAMPAIGN"}
            </span>
          </section>

          <section className="fc-section">
            <div className="fc-section-heading">
              <div><h2>Campaign Detection Radar</h2>
                <p>Candidate groups that meet every configured evidence condition.</p></div>
                <span>{data.campaigns.length} candidates</span>
            </div>

            {data.campaigns.length === 0 ? (
              <div className="fc-empty">
                <ShieldCheck size={30} />
                <strong>No qualifying campaign groups</strong>
                <p>No observed five-minute window currently satisfies the minimum transaction, account, merchant and bank thresholds.</p>
              </div>
            ) : (
              <div className="fc-campaign-list">
                {data.campaigns.map((campaign, index) => (
                  <article className="fc-campaign" key={campaign.window_start || index}>
                    <div><strong>Potential activity {index + 1}</strong>
                      <span>{formatTime(campaign.window_start)}</span></div>
                    <p>{campaign.transaction_count} transactions · {campaign.account_count} accounts · {campaign.merchant_count} merchants · {campaign.bank_count} banks</p>
                    <span className="fc-candidate-label">Requires analyst review — not confirmed fraud</span>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="fc-section">
            <div className="fc-section-heading">
              <div><h2>Non-default merchant activity timeline</h2>
                <p>Observed five-minute windows, with transaction-level evidence.</p></div>
                <span>{data.activity_windows.length} windows</span>
            </div>

            {data.activity_windows.length === 0 ? (
              <div className="fc-empty">
                <Database size={28} />
                <strong>No non-default merchant activity windows</strong>
                <p>There are no qualifying REVIEW or BLOCK records outside the default merchant.</p>
              </div>
            ) : (
              <div className="fc-window-list">
                {data.activity_windows.map((item, index) => {
                  const expanded = expandedWindow === index;
                  return (
                    <article className="fc-window" key={item.window_start}>
                      <button className="fc-window-toggle"
                        onClick={() => setExpandedWindow(expanded ? null : index)}>
                        <div className="fc-window-time">
                          <Clock3 size={17} />
                          <div><strong>{formatTime(item.window_start)}</strong>
                            <span>{item.transaction_count} flagged transactions</span></div>
                        </div>
                        <div className="fc-window-stats">
                          <span><Users size={14} /> {item.account_count} accounts</span>
                          <span><Store size={14} /> {item.merchant_count} merchants</span>
                          <span><Building2 size={14} /> {item.bank_count} banks</span>
                        </div>
                        <span className="fc-expand">{expanded ? "Hide evidence −" : "View evidence +"}</span>
                      </button>
                      <div className="fc-window-risk">
                        Average risk <strong>{item.average_risk ?? "N/A"}%</strong>
                        <span>Scenarios: {(item.scenarios || []).join(", ") || "Unspecified"}</span>
                      </div>
                      {expanded && (
                        <div className="fc-evidence">
                          <div><strong>Accounts</strong><p>{(item.accounts || []).join(", ") || "Not available"}</p></div>
                          <div><strong>Merchants</strong><p>{(item.merchants || []).join(", ") || "Not available"}</p></div>
                          <div><strong>Banks</strong><p>{(item.banks || []).join(", ") || "Not available"}</p></div>
                          <div><strong>Transaction IDs</strong><p>{(item.transaction_ids || []).join(", ") || "Not available"}</p></div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="fc-section fc-quality">
            <div className="fc-section-heading">
              <div><h2>Data Quality & Evidence Policy</h2>
                <p>Important context before interpreting suspicious activity.</p></div>
              <span>READ-ONLY ANALYSIS</span>
            </div>
            <div className="fc-warning">
              <AlertTriangle size={20} />
              <div><strong>Default merchant concentration detected</strong>
                <p>{data.data_quality?.warning}</p>
                <p><strong>{number(summary.default_merchant_transactions)}</strong> of {number(summary.suspicious_transactions)} flagged transactions use {data.data_quality?.default_merchant_id}.</p>
              </div>
            </div>
            <div className="fc-thresholds">
              <div><strong>{data.assessment_policy?.minimum_transactions}</strong><span>Minimum transactions</span></div>
              <div><strong>{data.assessment_policy?.minimum_distinct_accounts}</strong><span>Distinct accounts</span></div>
              <div><strong>{data.assessment_policy?.minimum_distinct_merchants}</strong><span>Distinct merchants</span></div>
              <div><strong>{data.assessment_policy?.minimum_distinct_banks}</strong><span>Distinct banks</span></div>
            </div>
            <p className="fc-footnote">Shared default merchant activity is excluded from strong campaign evidence. A candidate is not a confirmed fraud finding. This analysis does not modify transactions or investigation records.</p>
          </section>

          <footer className="fc-footer">
            <span>Source: persisted REVIEW and BLOCK transactions · SQLite</span>
            <span>Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString("en-IN") : "—"}</span>
          </footer>
        </>
      )}
    </main>
  );
}
