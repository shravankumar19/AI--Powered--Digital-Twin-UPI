import { API_BASE as API } from "../config/api.js";
import HelpSupport from "./HelpSupport.jsx";
import "./MyDigitalTwinPremium.css";
import "./SecurityCentre.css";
import { useEffect, useState, useCallback } from "react";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";
import {
  Activity, ShieldCheck, ShieldAlert, TrendingUp,
  BrainCircuit, LockKeyhole, CircleHelp, RefreshCw,
  CheckCircle2, Clock, AlertTriangle, Sparkles,
  Wallet, Fingerprint, ChevronRight, Mail, Info} from "lucide-react";



export default function PersonalWorkspacePages({ page, user }) {
  const preferencesStorageKey = `dtupi-account-settings:${user?.id ?? "unknown"}`;
  const [transactions, setTransactions] = useState([]);
  const [personalTransfers, setPersonalTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [twin, setTwin] = useState(null);
  const [twinError, setTwinError] = useState("");
  const [securityDetail, setSecurityDetail] = useState(null);
  const [securityUser, setSecurityUser] = useState(null);
  const [securityConfig, setSecurityConfig] = useState(null);
  const [securityActivityError, setSecurityActivityError] = useState("");
  const [securityActivities, setSecurityActivities] = useState([]);
  const [securityError, setSecurityError] = useState("");
  const [securityReload, setSecurityReload] = useState(0);
  const [securityRefreshing, setSecurityRefreshing] = useState(false);
  const [securityPreferences, setSecurityPreferences] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(preferencesStorageKey) || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      setSecurityPreferences(
        JSON.parse(localStorage.getItem(preferencesStorageKey) || "{}")
      );
    } catch {
      setSecurityPreferences({});
    }
  }, [preferencesStorageKey]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/my/transactions`, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Please log in again."
            : "Could not load your transaction data."
        );
      }

      const data = await response.json();
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      try {
        const transferResponse = await fetch(`${API}/my/transfers`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        });
        if (!transferResponse.ok) {
          throw new Error("Could not load personal transfer activity.");
        }
        const transferData = await transferResponse.json();
        setPersonalTransfers(Array.isArray(transferData.transfers) ? transferData.transfers : []);
      } catch (transferError) {
        setPersonalTransfers([]);
        console.error("Personal transfer analytics:", transferError);
      }

      try {
        const twinResponse = await fetch(`${API}/my/digital-twin`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        });

        if (!twinResponse.ok) {
          throw new Error("Could not load your Digital Twin profile.");
        }

        const twinData = await twinResponse.json();
        setTwin(twinData);
        setTwinError("");
      } catch (twinFetchError) {
        setTwin(null);
        setTwinError(twinFetchError.message || "Digital Twin data is unavailable.");
      }
    } catch (e) {
      setError(e.message || "Unable to connect to DT-UPI.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (page !== "Security & Privacy") return;

    let active = true;

    const loadSecurityData = async () => {
      setSecurityError("");
      setSecurityActivityError("");
      setSecurityRefreshing(true);

      const requests = await Promise.allSettled([
        fetch(`${API}/auth/me`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        }),
        fetch(`${API}/my/security-activity?limit=50`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        }),
        fetch(`${API}/my/security-config`, {
          credentials: "include",
          headers: { Accept: "application/json" }
        })
      ]);

      if (!active) return;

      const errors = [];

      // Account identity.
      try {
        if (requests[0].status !== "fulfilled" || !requests[0].value.ok) {
          const status = requests[0].status === "fulfilled"
            ? requests[0].value.status : 0;
          throw new Error(
            status === 401 || status === 403
              ? "Your session is unavailable. Please sign in again."
              : "Unable to load your account information."
          );
        }
        setSecurityUser(await requests[0].value.json());
      } catch (error) {
        errors.push(error.message || "Account information unavailable.");
      }

      // Personal security activity.
      try {
        if (requests[1].status !== "fulfilled" || !requests[1].value.ok) {
          const status = requests[1].status === "fulfilled"
            ? requests[1].value.status : 0;
          throw new Error(
            status === 401 || status === 403
              ? "Your security activity requires an active session."
              : "Unable to load your security activity."
          );
        }
        const activityData = await requests[1].value.json();
        setSecurityActivities(
          Array.isArray(activityData.activities) ? activityData.activities : []
        );
        setSecurityActivityError("");
      } catch (error) {
        setSecurityActivityError(
          error.message || "Security activity unavailable."
        );
      }

      // Backend session, model, SHAP and threshold configuration.
      try {
        if (requests[2].status !== "fulfilled" || !requests[2].value.ok) {
          throw new Error("Backend security configuration is unavailable.");
        }
        const configData = await requests[2].value.json();
        if (configData.status !== "success") {
          throw new Error("Backend returned an invalid security configuration.");
        }
        setSecurityConfig(configData);
      } catch (error) {
        setSecurityConfig(null);
        errors.push(error.message || "Security configuration unavailable.");
      }

      try {
        setSecurityPreferences(
          JSON.parse(localStorage.getItem(preferencesStorageKey) || "{}")
        );
      } catch {
        setSecurityPreferences({});
      }

      if (active) {
        setSecurityError(errors.join(" "));
        setSecurityRefreshing(false);
      }
    };

    loadSecurityData();

    return () => {
      active = false;
    };
  }, [page, securityReload]);


  const risk = t => Number(t.risk_percentage || 0);
  const amount = t => Number(t.amount || 0);

  const blocked = transactions.filter(t => String(t.decision).toUpperCase() === "BLOCK");
  const review = transactions.filter(t => String(t.decision).toUpperCase() === "REVIEW");
  const approved = transactions.filter(t => String(t.decision).toUpperCase() === "APPROVE");
  const highRisk = transactions.filter(t => risk(t) >= 70);

  const totalAmount = transactions.reduce((sum, t) => sum + amount(t), 0);
  const averageRisk = transactions.length
    ? transactions.reduce((sum, t) => sum + risk(t), 0) / transactions.length
    : 0;

  const money = n => "₹" + n.toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

  const styles = {
    page: {
      padding: "30px",
      maxWidth: "1450px",
      margin: "0 auto",
      color: "#1d1d1f",
      minHeight: "calc(100vh - 72px)"
    },
    muted: { color: "#86868b", lineHeight: 1.65 },
    card: {
      background: "#ffffff",
      border: "1px solid #e5e5ea",
      borderRadius: "20px",
      padding: "24px",
      boxShadow: "0 4px 18px rgba(0,0,0,0.035)"
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
      gap: "16px",
      marginTop: "25px"
    },
    title: {
      fontSize: "30px",
      fontWeight: 750,
      letterSpacing: "-1px",
      margin: "0 0 8px"
    }
  };

  function Layout({ title, subtitle, children }) {
    return (
      <div className={title === "My Digital Twin" ? "dt-twin-page" : undefined} style={styles.page}>
        <div style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap"
        }}>
          <div>
            <div style={{
              color: "#007aff",
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "1.7px",
              marginBottom: 12
            }}>
              <Sparkles size={13} style={{ verticalAlign: "middle", marginRight: 6 }} />
              DT-UPI PERSONAL WORKSPACE
            </div>
            <h1 style={styles.title}>{title}</h1>
            <p style={styles.muted}>{subtitle}</p>
          </div>

          <button
            onClick={() => {
              loadData();
              if (page === "Security & Privacy") {
                setSecurityReload(value => value + 1);
              }
            }}
            disabled={loading}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "11px 17px",
              border: "1px solid #d9e8ff",
              background: "#eaf3ff",
              color: "#007aff",
              borderRadius: 12,
              fontWeight: 650,
              cursor: "pointer"
            }}
          >
            <RefreshCw size={16} />
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div style={{
            ...styles.card,
            marginTop: 20,
            color: "#d92d20",
            background: "#fff5f4"
          }}>
            {error}
            <button onClick={loadData} style={{ marginLeft: 12 }}>
              Try again
            </button>
          </div>
        )}

        {children}

        <p style={{
          color: "#a1a1a6",
          fontSize: 11,
          marginTop: 28,
          textAlign: "center"
        }}>
          DT-UPI · Personal payment intelligence · Research simulation
        </p>
      </div>
    );
  }

  function Stat({ label, value, icon: Icon, color = "#007aff", note }) {
    return (
      <div style={styles.card}>
        <div style={{
          width: 43,
          height: 43,
          borderRadius: 14,
          background: `${color}12`,
          color,
          display: "grid",
          placeItems: "center",
          marginBottom: 18
        }}>
          <Icon size={21} />
        </div>
        <p style={{ ...styles.muted, fontSize: 13, marginBottom: 8 }}>
          {label}
        </p>
        <h2 style={{
          fontSize: 27,
          letterSpacing: "-0.8px",
          margin: 0,
          fontWeight: 750
        }}>
          {value}
        </h2>
        {note && (
          <p style={{ ...styles.muted, fontSize: 11, marginTop: 9 }}>
            {note}
          </p>
        )}
      </div>
    );
  }

  function Section({ title, subtitle, icon: Icon, children }) {
    return (
      <section style={{
        ...styles.card,
        marginTop: 20,
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        overflow: "hidden",
      }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 20 }}>
          {Icon && (
            <div style={{
              width: 39,
              height: 39,
              display: "grid",
              placeItems: "center",
              borderRadius: 12,
              background: "#eaf3ff",
              color: "#007aff"
            }}>
              <Icon size={19} />
            </div>
          )}
          <div>
            <h3 style={{ fontSize: 16, margin: 0 }}>{title}</h3>
            {subtitle && (
              <p style={{ ...styles.muted, fontSize: 12, marginTop: 4 }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {children}
      </section>
    );
  }

  const line = {
    border: 0,
    borderTop: "1px solid #f0f0f2",
    margin: "18px 0"
  };

  if (page === "Security & Privacy") {
    const user = securityUser || {};
    const preferences = securityPreferences || {};
    const profile = twin?.profile || {};
    const dateFormat = value => {
      if (!value) return "Date unavailable";
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? "Date unavailable"
        : date.toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
          }) + " IST";
    };

    const formatDuration = seconds => {
      if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) {
        return "Unavailable";
      }
      const value = Number(seconds);
      if (value % 3600 === 0) return `${value / 3600} hours`;
      if (value % 60 === 0) return `${value / 60} minutes`;
      return `${value} seconds`;
    };

    const preferenceRows = [
      ["Personal analytics", "analyticsConsent", "Controls the local preference for displaying personal transaction insights."],
      ["Mask transaction amounts", "maskAmounts", "Controls the local display preference where supported."],
      ["Transaction alerts", "transactionAlerts", "Saved notification preference; backend enforcement is not verified."],
      ["Fraud risk alerts", "fraudAlerts", "Saved notification preference; backend enforcement is not verified."],
      ["Email notifications", "emailAlerts", "Saved notification preference; backend delivery is not verified."]
    ];

    const activityLabel = action =>
      action === "LOGIN" ? "Signed in" : action === "LOGOUT" ? "Signed out" : action;

    return (
      <div className="security-centre">
        <div className="security-hero">
          <div className="security-hero-copy">
            <div className="security-eyebrow">
              <ShieldCheck size={15} /> DT-UPI · PERSONAL SECURITY
            </div>
            <h1>Security &amp; Data Governance</h1>
            <p>
              Understand how your account is authenticated, how your
              transaction intelligence is used, and what activity is recorded.
            </p>
            <div className="security-hero-tags">
              <span><span className="security-live-dot" /> Authenticated workspace</span>
              <span><LockKeyhole size={13} /> Session protected</span>
              <span><BrainCircuit size={13} /> Research simulation</span>
            </div>
          </div>
          <div className="security-hero-mark">
            <div className="security-orbit security-orbit-one" />
            <div className="security-orbit security-orbit-two" />
            <div className="security-shield"><ShieldCheck size={42} /></div>
          </div>
        </div>

        {securityError && (
          <div className="security-error" role="alert">
            <AlertTriangle size={18} />
            <span>{securityError}</span>
            <button type="button" onClick={() => setSecurityReload(v => v + 1)}>
              Retry
            </button>
          </div>
        )}

        <div className="security-section-heading">
          <div>
            <span className="security-kicker">ACCOUNT OVERVIEW</span>
            <h2>Your protection status</h2>
          </div>
          <button
            type="button"
            className="security-refresh"
            onClick={() => setSecurityReload(v => v + 1)}
            disabled={securityRefreshing}
          >
            <RefreshCw size={15} className={securityRefreshing ? "security-refresh-spinning" : ""} />
            {securityRefreshing ? "Refreshing..." : "Refresh security data"}
          </button>
        </div>

        <div className="security-metric-grid">
          <article className="security-metric">
            <span className="security-metric-icon"><Fingerprint size={20} /></span>
            <span className="security-metric-label">Account identity</span>
            <strong>{user.id ? `#${user.id}` : "Loading"}</strong>
            <small>{user.role || "Awaiting account data"}</small>
          </article>
          <article className="security-metric">
            <span className="security-metric-icon"><Activity size={20} /></span>
            <span className="security-metric-label">Security events</span>
            <strong>{securityError ? "—" : securityActivities.length}</strong>
            <small>Visible sign-in and sign-out records</small>
          </article>
          <article className="security-metric">
            <span className="security-metric-icon"><Wallet size={20} /></span>
            <span className="security-metric-label">Transactions loaded</span>
            <strong>{transactions.length}</strong>
            <small>Personal transaction records currently loaded</small>
          </article>
          <article className="security-metric">
            <span className="security-metric-icon"><BrainCircuit size={20} /></span>
            <span className="security-metric-label">AI model</span>
            <strong className="security-model-value">{securityConfig?.model?.name || "Unavailable"}</strong>
            <small>Backend model identifier</small>
          </article>
        </div>

        <div className="security-content-grid">
          <section className="security-panel">
            <div className="security-panel-heading">
              <div className="security-panel-icon"><Fingerprint size={19} /></div>
              <div>
                <h3>Account &amp; access identity</h3>
                <p>Information returned by your authenticated account endpoint.</p>
              </div>
            </div>
            {user.id ? (
              <div className="security-info-list">
                <div><span>Full name</span><strong>{user.full_name || "Not provided"}</strong></div>
                <div><span>Email address</span><strong>{user.email || "Not provided"}</strong></div>
                <div><span>Account role</span><strong>{user.role || "Unavailable"}</strong></div>
                <div><span>Account status</span><strong className="security-status">{user.status || "Unavailable"}</strong></div>
                <div><span>Account created</span><strong>{dateFormat(user.created_at)}</strong></div>
              </div>
            ) : (
              <p className="security-muted">{securityError || "Loading authenticated account details…"}</p>
            )}
            <div className="security-note">
              <ShieldCheck size={16} />
              Your personal workspace endpoints use the authenticated session and role checks.
            </div>
          </section>

          <section className="security-panel">
            <div className="security-panel-heading">
              <div className="security-panel-icon"><LockKeyhole size={19} /></div>
              <div>
                <h3>Session protection</h3>
                <p>Limits enforced by the backend authentication layer.</p>
              </div>
            </div>
            <div className="security-session-grid">
              <div>
                <span>Idle timeout</span>
                <strong>{formatDuration(securityConfig?.session?.idle_timeout_seconds)}</strong>
                <small>Expires after inactivity.</small>
              </div>
              <div>
                <span>Absolute lifetime</span>
                <strong>{formatDuration(securityConfig?.session?.absolute_timeout_seconds)}</strong>
                <small>Maximum session age.</small>
              </div>
            </div>
            <div className="security-note">
              <Info size={16} />
              These are backend session limits, not a live countdown of your current session.
            </div>
          </section>
        </div>

        <section className="security-panel security-activity-panel">
          <div className="security-panel-heading">
            <div className="security-panel-icon"><Clock size={19} /></div>
            <div>
              <h3>Personal security activity</h3>
              <p>Login and logout events recorded for your account only.</p>
            </div>
            <span className="security-count">{securityActivities.length} events</span>
          </div>

          {securityActivityError ? (
            <div className="security-empty">
              {securityActivityError} Use Refresh security data to try again.
            </div>
          ) : securityActivities.length ? (
            <div className="security-timeline">
              {securityActivities.map((event, index) => (
                <div className="security-event" key={event.id || `${event.action}-${event.created_at}-${index}`}>
                  <span className={`security-event-marker ${event.action === "LOGIN" ? "is-login" : "is-logout"}`}>
                    {event.action === "LOGIN" ? <CheckCircle2 size={16} /> : <LockKeyhole size={15} />}
                  </span>
                  <div className="security-event-copy">
                    <strong>{activityLabel(event.action)}</strong>
                    <span>{dateFormat(event.created_at)}</span>
                  </div>
                  <span className={`security-event-badge ${event.action === "LOGIN" ? "is-login" : "is-logout"}`}>
                    {event.action}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="security-empty">
              {loading ? "Loading your activity…" : "No login or logout events are currently available."}
            </div>
          )}
          <p className="security-footnote">
            Only visible LOGIN and LOGOUT records are shown. Device identity and location are not inferred from the recorded connection address.
          </p>
        </section>

        <div className="security-content-grid">
          <section className="security-panel">
            <div className="security-panel-heading">
              <div className="security-panel-icon"><BrainCircuit size={19} /></div>
              <div>
                <h3>AI model transparency</h3>
                <p>What powers transaction risk assessment.</p>
              </div>
            </div>
            <div className="security-model-card">
              <span>ACTIVE BACKEND MODEL</span>
              <strong>{securityConfig?.model?.name || "Unavailable"}</strong>
              <p>
                The model evaluates simulated transaction features and returns
                a risk assessment used by DT-UPI's decision workflow.
              </p>
            </div>
            <div className="security-info-list">
              <div><span>Model readiness</span><strong>{securityConfig?.model?.loaded ? "Ready" : "Unavailable"}</strong></div>
              <div><span>SHAP readiness</span><strong>{securityConfig?.explainability?.loaded ? "Ready" : "Unavailable"}</strong></div>
              <div><span>Risk outcomes</span><strong>APPROVE · REVIEW · BLOCK</strong></div>
              <div><span>Review threshold</span><strong>{securityConfig?.risk_thresholds?.review != null ? `${Number(securityConfig.risk_thresholds.review) <= 1 ? Number(securityConfig.risk_thresholds.review) * 100 : Number(securityConfig.risk_thresholds.review)}%` : "Unavailable"}</strong></div>
              <div><span>Block threshold</span><strong>{securityConfig?.risk_thresholds?.block != null ? `${Number(securityConfig.risk_thresholds.block) <= 1 ? Number(securityConfig.risk_thresholds.block) * 100 : Number(securityConfig.risk_thresholds.block)}%` : "Unavailable"}</strong></div>
              <div><span>Explainability</span><strong>{securityConfig?.explainability?.loaded ? "SHAP TreeExplainer · Ready" : "Unavailable"}</strong></div>
            </div>
            <p className="security-footnote">
              This identifies the configured backend model; it is not a claim of independent security certification or real-world banking accuracy.
            </p>
          </section>

          <section className="security-panel">
            <div className="security-panel-heading">
              <div className="security-panel-icon"><Activity size={19} /></div>
              <div>
                <h3>Digital Twin data scope</h3>
                <p>Behavioural intelligence derived from your simulation history.</p>
              </div>
            </div>
            <div className="security-data-stat">
              <strong>{profile.transaction_count ?? "—"}</strong>
              <span>Transactions observed by your Digital Twin</span>
            </div>
            <div className="security-info-list">
              <div><span>Data scope</span><strong>{twin?.data_scope || "Awaiting profile data"}</strong></div>
              <div><span>Behaviour profile</span><strong>{twinError ? "Unavailable" : twin ? "Loaded" : "Loading"}</strong></div>
            </div>
            <p className="security-footnote">
              The Digital Twin analyses transaction patterns in this research simulation. It is not a real bank account or a payment credential store.
            </p>
          </section>
        </div>

        <section className="security-panel">
          <div className="security-panel-heading">
            <div className="security-panel-icon"><ShieldCheck size={19} /></div>
            <div>
              <h3>Data usage &amp; local preferences</h3>
              <p>Preferences saved in this browser. These are not verified backend consent controls.</p>
            </div>
          </div>
          <div className="security-preference-list">
            {preferenceRows.map(([label, key, description]) => {
              const enabled = preferences[key] ?? ({
                analyticsConsent: true,
                maskAmounts: false,
                transactionAlerts: true,
                fraudAlerts: true,
                emailAlerts: true
              }[key]);
              return (
                <div className="security-preference-row" key={key}>
                  <div>
                    <strong>{label}</strong>
                    <p>{description}</p>
                  </div>
                  <button
                    type="button"
                    className={`security-toggle ${enabled ? "is-on" : "is-off"}`}
                    role="switch"
                    aria-checked={Boolean(enabled)}
                    aria-label={`${label}: ${enabled ? "on" : "off"}`}
                    onClick={() => {
                      const next = { ...preferences, [key]: !enabled };
                      try {
                        localStorage.setItem(preferencesStorageKey, JSON.stringify(next));
                        setSecurityPreferences(next);
                      } catch {
                        setSecurityError("Could not save this browser preference.");
                      }
                    }}
                  >
                    <span className="security-toggle-knob" />
                    <span>{enabled ? "ON" : "OFF"}</span>
                  </button>
                </div>
              );
            })}
          </div>
          <p className="security-footnote">
            Changing these preferences is done in Account Settings. Some preferences may currently be display-only and are not enforced by every feature.
          </p>
        </section>

        <section className="security-research-warning">
          <div className="security-warning-icon"><AlertTriangle size={21} /></div>
          <div>
            <h3>Research simulation safety</h3>
            <p>
              DT-UPI is an academic research simulation, not a bank, UPI application,
              or certified payment security service. Never enter real UPI PINs,
              banking passwords, card details, or banking one-time passwords.
              Use simulated financial information only.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (page === "Help & Support") return <HelpSupport />;

  if (page === "My Digital Twin") {
    const profile = twin?.profile;
    const behaviour = twin?.behaviour_analysis;
    const insights = Array.isArray(twin?.insights) ? twin.insights : [];
    const merchants = profile?.top_merchants || [];
    const activity = (profile?.hourly_activity || [])
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const change = profile?.recent_amount_change_percent;
    const changeLabel = change === null || change === undefined
      ? "Not enough historical data"
      : `${change > 0 ? "+" : ""}${change}% compared with previous activity`;

    return (
      <Layout
        title="My Digital Twin"
        subtitle="A personal behavioural profile built from your recorded payment simulations."
      >
        {loading && !profile ? (
          <Section title="Building your profile" icon={BrainCircuit}>
            <p style={styles.muted}>Loading your personal transaction patterns...</p>
          </Section>
        ) : twinError ? (
          <Section title="Digital Twin unavailable" icon={AlertTriangle}>
            <p style={styles.muted}>{twinError}</p>
          </Section>
        ) : (
          <>
            <div className="twin-metrics-grid" style={styles.grid}>
              <Stat
                label="Transactions observed"
                value={profile?.transaction_count ?? transactions.length}
                icon={Activity}
                note="Your recorded activity"
              />
              <Stat
                label="Total simulated value"
                value={money(profile?.total_amount ?? totalAmount)}
                icon={Wallet}
                color="#34a853"
                note="Cumulative transaction value"
              />
              <Stat
                label="Average transaction"
                value={money(profile?.average_amount ?? 0)}
                icon={TrendingUp}
                color="#007aff"
                note="Per recorded transaction"
              />
              <Stat
                label="Average risk score"
                value={`${Number(profile?.average_risk ?? averageRisk).toFixed(1)}%`}
                icon={BrainCircuit}
                color="#af52de"
                note="Recorded model risk"
              />
            </div>

            <div className="twin-section-grid">
            <Section
              title="Personal Behavioural Intelligence"
              subtitle="Compares each new transaction with your own previously recorded payment behaviour."
              icon={Fingerprint}
            >
              {!behaviour ? (
                <div style={{
                  padding: 18,
                  borderRadius: 14,
                  background: "#f5f8fc",
                  color: "#64748b"
                }}>
                  <strong>Waiting for behavioural analysis</strong>
                  <p style={{ ...styles.muted, fontSize: 13, marginTop: 7 }}>
                    No saved behavioural analysis is available yet. Run a new transaction simulation to generate one.
                  </p>
                </div>
              ) : behaviour.status === "learning" ? (
                <div style={{
                  padding: 18,
                  borderRadius: 14,
                  background: "#fff8e8"
                }}>
                  <strong style={{ color: "#9a6700" }}>Digital Twin is learning</strong>
                  <p style={{ ...styles.muted, fontSize: 13, marginTop: 7 }}>
                    {behaviour.message || "More previous transactions are needed to establish your personal baseline."}
                  </p>
                  <p style={{ fontSize: 13, marginTop: 10 }}>
                    History: <strong>{behaviour.history_count ?? 0}</strong> / {behaviour.minimum_required ?? 5} required transactions
                  </p>
                </div>
              ) : (
                <>
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                    gap: 14
                  }}>
                    <div style={{
                      padding: 20,
                      borderRadius: 16,
                      background: "#f5f8fc",
                      border: "1px solid #e8edf5"
                    }}>
                      <p style={{ ...styles.muted, fontSize: 12 }}>Behaviour score</p>
                      <div style={{
                        fontSize: 34,
                        fontWeight: 800,
                        letterSpacing: "-1px",
                        marginTop: 5
                      }}>
                        {Number.isFinite(Number(behaviour.behaviour_score))
                          ? `${behaviour.behaviour_score}/100`
                          : "N/A"}
                      </div>
                      <div style={{
                        height: 9,
                        background: "#e5e7eb",
                        borderRadius: 20,
                        overflow: "hidden",
                        marginTop: 13
                      }}>
                        <div style={{
                          height: "100%",
                          width: `${Math.max(0, Math.min(100, Number(behaviour.behaviour_score) || 0))}%`,
                          background: Number(behaviour.behaviour_score) >= 60
                            ? "#ff3b30"
                            : Number(behaviour.behaviour_score) >= 35
                              ? "#ff9f0a"
                              : "#34a853",
                          borderRadius: 20,
                          transition: "width .3s"
                        }} />
                      </div>
                    </div>

                    <div style={{
                      padding: 20,
                      borderRadius: 16,
                      background: behaviour.risk_level === "HIGH"
                        ? "#fff1f0"
                        : behaviour.risk_level === "MEDIUM"
                          ? "#fff8e8"
                          : "#effaf2",
                      border: "1px solid #e8edf5"
                    }}>
                      <p style={{ ...styles.muted, fontSize: 12 }}>Behaviour risk level</p>
                      <div style={{
                        fontSize: 27,
                        fontWeight: 800,
                        marginTop: 9,
                        color: behaviour.risk_level === "HIGH"
                          ? "#d92d20"
                          : behaviour.risk_level === "MEDIUM"
                            ? "#b7791f"
                            : "#248a45"
                      }}>
                        {behaviour.risk_level || "UNKNOWN"}
                      </div>
                      <p style={{ ...styles.muted, fontSize: 11, marginTop: 7 }}>
                        {behaviour.is_anomaly
                          ? "Unusual behaviour detected"
                          : "No strong anomaly detected"}
                      </p>
                    </div>

                    <div style={{
                      padding: 20,
                      borderRadius: 16,
                      background: "#f5f8fc",
                      border: "1px solid #e8edf5"
                    }}>
                      <p style={{ ...styles.muted, fontSize: 12 }}>History analysed</p>
                      <div style={{
                        fontSize: 34,
                        fontWeight: 800,
                        marginTop: 5
                      }}>
                        {behaviour.history_count ?? 0}
                      </div>
                      <p style={{ ...styles.muted, fontSize: 11, marginTop: 7 }}>
                        Previous transactions compared
                      </p>
                    </div>
                  </div>

                  <div style={{
                    marginTop: 20,
                    padding: 18,
                    border: "1px solid #e5e5ea",
                    borderRadius: 15
                  }}>
                    <strong style={{ fontSize: 14 }}>Your personal baseline</strong>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                      gap: 18,
                      marginTop: 16
                    }}>
                      <div>
                        <p style={{ ...styles.muted, fontSize: 12 }}>Median transaction amount</p>
                        <strong style={{ fontSize: 19 }}>
                          {behaviour.baseline?.median_transaction_amount != null
                            ? money(behaviour.baseline.median_transaction_amount)
                            : "N/A"}
                        </strong>
                      </div>
                      <div>
                        <p style={{ ...styles.muted, fontSize: 12 }}>Known merchants</p>
                        <strong style={{ fontSize: 19 }}>
                          {behaviour.baseline?.known_merchants ?? "N/A"}
                        </strong>
                      </div>
                      <div>
                        <p style={{ ...styles.muted, fontSize: 12 }}>Known transaction types</p>
                        <strong style={{ fontSize: 13 }}>
                          {behaviour.baseline?.known_transaction_types?.join(", ") || "N/A"}
                        </strong>
                      </div>
                      <div>
                        <p style={{ ...styles.muted, fontSize: 12 }}>Recorded active hours (IST)</p>
                        <strong style={{ fontSize: 13 }}>
                          {behaviour.baseline?.recorded_active_hours?.length
                            ? behaviour.baseline.recorded_active_hours
                                .map(hour => `${String(hour).padStart(2, "0")}:00`)
                                .join(", ")
                            : "N/A"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 20 }}>
                    <strong style={{ fontSize: 14 }}>Detected behavioural factors</strong>

                    {Array.isArray(behaviour.reasons) && behaviour.reasons.length > 0 ? (
                      behaviour.reasons.map((reason, index) => (
                        <div key={`${reason.factor}-${index}`} style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 12,
                          padding: "15px 0",
                          borderBottom: index === behaviour.reasons.length - 1
                            ? "none"
                            : "1px solid #f0f0f2"
                        }}>
                          <AlertTriangle size={19} color="#ff9f0a" />
                          <div style={{ flex: 1 }}>
                            <strong>{reason.factor}</strong>
                            <p style={{ ...styles.muted, fontSize: 13, marginTop: 5 }}>
                              {reason.details}
                            </p>
                          </div>
                          <strong>{reason.score}</strong>
                        </div>
                      ))
                    ) : (
                      <p style={{
                        ...styles.muted,
                        fontSize: 13,
                        padding: "12px 0"
                      }}>
                        No unusual behavioural factors were detected in the latest analysis.
                      </p>
                    )}
                  </div>

                  <p style={{
                    ...styles.muted,
                    fontSize: 12,
                    marginTop: 16,
                    padding: 13,
                    background: "#f5f8fc",
                    borderRadius: 10
                  }}>
                    {behaviour.message || "Behavioural analysis is based on your recorded transaction history."}
                    {" "}This behavioural score is separate from the XGBoost fraud prediction and does not guarantee payment safety.
                  </p>
                </>
              )}
            </Section>

            <Section
              title="Behaviour changes"
              subtitle="Comparison of your latest 20 transactions with the previous 20, when available."
              icon={TrendingUp}
            >
              <div style={styles.grid}>
                <Stat
                  label="Recent average"
                  value={money(profile?.recent_average_amount ?? 0)}
                  icon={Activity}
                  color="#007aff"
                />
                <Stat
                  label="Previous average"
                  value={money(profile?.previous_average_amount ?? 0)}
                  icon={Clock}
                  color="#8e8e93"
                />
              </div>
              <p style={{ ...styles.muted, marginTop: 18 }}>
                Average amount change: <strong>{changeLabel}</strong>
              </p>
            </Section>

            <Section
              title="Merchant preferences"
              subtitle="Your most frequently used merchants in recorded transactions."
              icon={Wallet}
            >
              {merchants.length ? merchants.map((item, index) => (
                <div key={item.merchant} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "13px 0",
                  borderBottom: index === merchants.length - 1 ? "none" : "1px solid #f0f0f2"
                }}>
                  <div>
                    <strong>{item.merchant}</strong>
                    <p style={{ ...styles.muted, fontSize: 12, margin: "4px 0 0" }}>
                      Merchant preference #{index + 1}
                    </p>
                  </div>
                  <strong>{item.count} transactions</strong>
                </div>
              )) : <p style={styles.muted}>No merchant activity recorded yet.</p>}
            </Section>

            <Section
              title="Activity patterns"
              subtitle="Peak transaction activity by local India time (IST)."
              icon={Activity}
            >
              {activity.length ? activity.map(item => (
                <div key={item.hour} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "12px 0",
                  borderBottom: "1px solid #f0f0f2"
                }}>
                  <span style={styles.muted}>
                    {String(item.hour).padStart(2, "0")}:00 – {String((item.hour + 1) % 24).padStart(2, "0")}:00
                  </span>
                  <strong>{item.count} transactions</strong>
                </div>
              )) : <p style={styles.muted}>No timestamp patterns available yet.</p>}
            </Section>

            <Section
              title="Behaviour intelligence"
              subtitle="Explanations generated from your recorded transaction history."
              icon={BrainCircuit}
            >
              {insights.length ? insights.map((item, index) => (
                <div key={`${item.title}-${index}`} style={{
                  padding: "15px 0",
                  borderBottom: index === insights.length - 1 ? "none" : "1px solid #f0f0f2"
                }}>
                  <strong>{item.title}</strong>
                  <p style={{ ...styles.muted, margin: "7px 0 0", fontSize: 13 }}>
                    {item.message}
                  </p>
                </div>
              )) : <p style={styles.muted}>More transaction activity is needed to generate insights.</p>}
            </Section>

            <Section
              title="Recorded risk profile"
              subtitle="Historical risk indicators, not a guarantee of future safety."
              icon={ShieldCheck}
            >
              <div style={styles.grid}>
                <Stat
                  label="High-risk transactions"
                  value={profile?.high_risk_count ?? highRisk.length}
                  icon={AlertTriangle}
                  color="#ff9f0a"
                />
                <Stat
                  label="Approved"
                  value={profile?.decisions?.find(item => item.decision === "APPROVE")?.count ?? approved.length}
                  icon={CheckCircle2}
                  color="#34a853"
                />
                <Stat
                  label="Under review"
                  value={profile?.decisions?.find(item => item.decision === "REVIEW")?.count ?? review.length}
                  icon={Clock}
                  color="#ff9f0a"
                />
                <Stat
                  label="Blocked"
                  value={profile?.decisions?.find(item => item.decision === "BLOCK")?.count ?? blocked.length}
                  icon={ShieldAlert}
                  color="#ff3b30"
                />
              </div>
            </Section>
            </div>
          </>
        )}
      </Layout>
    );
  }

  if (page === "Transaction Analytics") {
    const completedTransfers = personalTransfers.filter(t => String(t.status || "").toUpperCase() === "COMPLETED");
    const pendingTransfers = personalTransfers.filter(t => String(t.status || "").toUpperCase() === "PENDING_REVIEW");
    const rejectedTransfers = personalTransfers.filter(t => String(t.status || "").toUpperCase() === "REJECTED");
    const failedTransfers = personalTransfers.filter(t => String(t.status || "").toUpperCase() === "FAILED");
    const transferAmount = t => Number(t.amount ?? (Number(t.amount_paise || 0) / 100));
    const settledTransferValue = completedTransfers.reduce((sum, t) => sum + transferAmount(t), 0);
    const sentTransfers = completedTransfers.filter(t => String(t.direction || "").toUpperCase() === "SENT").length;
    const receivedTransfers = completedTransfers.filter(t => String(t.direction || "").toUpperCase() === "RECEIVED").length;
    const decisionData = [
      { name: "Approved", value: approved.length, color: "#16a36a" },
      { name: "Review", value: review.length, color: "#e99a20" },
      { name: "Blocked", value: blocked.length, color: "#e05252" }
    ];

    const riskData = [
      {
        name: "Low",
        count: transactions.filter(t => risk(t) < 40).length,
        color: "#16a36a"
      },
      {
        name: "Medium",
        count: transactions.filter(t => risk(t) >= 40 && risk(t) < 70).length,
        color: "#e99a20"
      },
      {
        name: "High",
        count: highRisk.length,
        color: "#e05252"
      }
    ];

    const approvalRate = transactions.length
      ? (approved.length / transactions.length) * 100
      : 0;

    const analyticsCard = {
      background: "var(--ta-surface)",
      border: "1px solid var(--ta-border)",
      borderRadius: 18,
      padding: 22,
      boxShadow: "0 5px 22px rgba(25,45,75,0.045)",
      minWidth: 0
    };

    const chartTooltip = {
      borderRadius: 12,
      border: "1px solid var(--ta-border)",
      boxShadow: "0 8px 24px rgba(20,35,60,0.10)"
    };

    return (
      <Layout
        title="Transaction Analytics"
        subtitle="A clear view of your payment activity, decisions and transaction risk."
      >
        <div className="transaction-analytics-theme">
        <div style={{
          marginTop: 24,
          padding: "20px 22px",
          borderRadius: 18,
          background: "var(--ta-surface)",
          border: "1px solid var(--ta-border)",
          color: "var(--ta-text)",
          boxShadow: "0 5px 22px rgba(25,45,75,0.045)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap"
        }}>
          <div>
            <div style={{
              fontSize: 10,
              letterSpacing: 1.8,
              fontWeight: 800,
              color: "var(--ta-muted)",
              marginBottom: 8
            }}>
              PERSONAL ANALYTICS OVERVIEW
            </div>
            <div style={{ fontSize: 20, fontWeight: 750 }}>
              Your payment intelligence
            </div>
            <div style={{
              fontSize: 12,
              color: "var(--ta-muted)",
              marginTop: 6
            }}>
              AI-tested research transactions and completed demo-wallet transfers are tracked separately.
            </div>
          </div>
          <div style={{
            padding: "9px 13px",
            borderRadius: 10,
            background: "var(--ta-soft)",
            border: "1px solid var(--ta-border)",
            color: "#356da8",
            fontSize: 12,
            fontWeight: 650
          }}>
            <Activity size={14} style={{ verticalAlign: "middle", marginRight: 7 }} />
            {transactions.length} AI records · {personalTransfers.length} transfer records
          </div>
        </div>

        <div style={{
          marginTop: 22,
          marginBottom: 10,
          paddingBottom: 10,
          borderBottom: "1px solid var(--ta-border)"
        }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: "#3971b8" }}>
            AI RESEARCH ANALYTICS
          </div>
          <div style={{ fontSize: 12, color: "var(--ta-muted)", marginTop: 5 }}>
            Transactions sent to the fraud-detection model for risk scoring and decision classification.
          </div>
        </div>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
          gap: 15,
          marginTop: 18
        }}>
          <Stat
            label="Total transactions"
            value={transactions.length.toLocaleString("en-IN")}
            icon={Activity}
            color="#2676c9"
            note="Your recorded payment count"
          />
          <Stat
            label="Total value analysed by AI"
            value={money(totalAmount)}
            icon={BrainCircuit}
            color="#16a36a"
            note="Sum of simulated amounts analysed — not settled money"
          />
          <Stat
            label="Approval rate"
            value={`${approvalRate.toFixed(1)}%`}
            icon={CheckCircle2}
            color="#16a36a"
            note="Share of transactions approved"
          />
          <Stat
            label="Average risk score"
            value={`${averageRisk.toFixed(1)}%`}
            icon={BrainCircuit}
            color="#8b65c7"
            note="Average recorded model risk"
          />
        </div>

        <div style={{
          marginTop: 22,
          marginBottom: 10,
          paddingBottom: 10,
          borderBottom: "1px solid var(--ta-border)"
        }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: "#3971b8" }}>
            PERSONAL TRANSFER ACTIVITY
          </div>
          <div style={{ fontSize: 12, color: "var(--ta-muted)", marginTop: 5 }}>
            Completed money movements between demo accounts. These are separate from AI research simulations.
          </div>
        </div>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
          gap: 15,
          marginTop: 15
        }}>
          <Stat label="Completed personal transfers" value={completedTransfers.length.toLocaleString("en-IN")} icon={CheckCircle2} color="#16a36a" note={`${sentTransfers} sent · ${receivedTransfers} received`} />
          <Stat label="Settled transfer activity" value={money(settledTransferValue)} icon={Wallet} color="#2676c9" note="Completed sent and received transfers combined" />
          <Stat label="Pending review" value={pendingTransfers.length} icon={Clock} color="#e99a20" note="Personal transfers awaiting review" />
          <Stat label="Rejected / failed" value={rejectedTransfers.length + failedTransfers.length} icon={ShieldAlert} color="#e05252" note={`${rejectedTransfers.length} rejected · ${failedTransfers.length} failed`} />
        </div>

        {loading ? (
          <Section title="Preparing your analytics" subtitle="Loading your personal transaction records." icon={RefreshCw}>
            <p style={styles.muted}>Please wait while your analytics are loaded...</p>
          </Section>
        ) : transactions.length === 0 && personalTransfers.length === 0 ? (
          <Section title="Your analytics will appear here" subtitle="There are no personal transactions to analyse yet." icon={Activity}>
            <div style={{
              textAlign: "center",
              padding: "30px 12px"
            }}>
              <div style={{
                width: 58,
                height: 58,
                borderRadius: 18,
                background: "#edf5ff",
                color: "#2676c9",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 14px"
              }}>
                <TrendingUp size={27} />
              </div>
              <strong style={{ fontSize: 15 }}>No transaction data yet</strong>
              <p style={{ ...styles.muted, fontSize: 13, maxWidth: 430, margin: "9px auto 0" }}>
                Run a transaction in the UPI Transaction Simulator while signed in. Your personal charts and insights will appear here when records are available.
              </p>
            </div>
          </Section>
        ) : (
          <>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,390px),1fr))",
              gap: 18,
              marginTop: 20
            }}>
              <section style={analyticsCard}>
                <div style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 16, color: "var(--ta-text)" }}>
                    Payment decision breakdown
                  </h3>
                  <p style={{ ...styles.muted, fontSize: 12, marginTop: 5 }}>
                    How the model classified your transactions.
                  </p>
                </div>
                <div style={{ width: "100%", height: 245 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={decisionData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={91}
                        paddingAngle={4}
                        stroke="none"
                      >
                        {decisionData.map(item => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={chartTooltip} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                  gap: 8
                }}>
                  {decisionData.map(item => (
                    <div key={item.name} style={{
                      padding: "11px 8px",
                      borderRadius: 11,
                      background: "var(--ta-soft)",
                      textAlign: "center"
                    }}>
                      <div style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: item.color,
                        margin: "0 auto 7px"
                      }} />
                      <div style={{ fontSize: 18, fontWeight: 750, color: "var(--ta-text)" }}>
                        {item.value}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--ta-muted)", marginTop: 3 }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: 10, color: "var(--ta-muted)", marginTop: 3 }}>
                        {transactions.length
                          ? `${(item.value / transactions.length * 100).toFixed(1)}%`
                          : "0%"}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section style={analyticsCard}>
                <div style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 16, color: "var(--ta-text)" }}>
                    Transaction risk profile
                  </h3>
                  <p style={{ ...styles.muted, fontSize: 12, marginTop: 5 }}>
                    Distribution based on recorded risk percentages.
                  </p>
                </div>
                <div style={{ width: "100%", height: 245 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={riskData}
                      margin={{ top: 12, right: 12, left: -18, bottom: 5 }}
                    >
                      <CartesianGrid stroke="var(--ta-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: "#758399", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: "#758399", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={chartTooltip} />
                      <Bar dataKey="count" name="Transactions" radius={[7, 7, 0, 0]}>
                        {riskData.map(item => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div style={{
                  display: "grid",
                  gap: 11,
                  marginTop: 5
                }}>
                  {[
                    ["Low risk", "Below 40%", "#16a36a"],
                    ["Medium risk", "40% to below 70%", "#e99a20"],
                    ["High risk", "70% and above", "#e05252"]
                  ].map(([label, range, color]) => (
                    <div key={label} style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      fontSize: 12
                    }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--ta-text-secondary)", fontWeight: 650 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
                        {label}
                      </span>
                      <span style={{ color: "var(--ta-muted)" }}>{range}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <Section
              title="What these numbers mean"
              subtitle="A simple explanation of your payment analytics."
              icon={BrainCircuit}
            >
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
                gap: 12
              }}>
                {[
                  {
                    title: "Approved",
                    description: "Transactions classified by the model as approved.",
                    color: "#16a36a"
                  },
                  {
                    title: "Under review",
                    description: "Transactions flagged for additional checking.",
                    color: "#e99a20"
                  },
                  {
                    title: "Blocked",
                    description: "Transactions classified by the model as blocked.",
                    color: "#e05252"
                  },
                  {
                    title: "High risk",
                    description: "Transactions with a recorded risk score of 70% or higher.",
                    color: "#8b65c7"
                  }
                ].map(item => (
                  <div key={item.title} style={{
                    padding: 15,
                    borderRadius: 13,
                    background: "var(--ta-soft)",
                    borderLeft: `3px solid ${item.color}`
                  }}>
                    <strong style={{ fontSize: 13, color: "var(--ta-text)" }}>
                      {item.title}
                    </strong>
                    <p style={{ ...styles.muted, fontSize: 12, margin: "6px 0 0" }}>
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
              <p style={{
                ...styles.muted,
                fontSize: 11,
                marginTop: 17
              }}>
                Risk scores and decisions are research-simulation outputs. They are indicators, not proof that a transaction is fraudulent or safe.
              </p>
            </Section>
          </>
        )}
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      title="My AI Risk Insights"
      subtitle="Personal risk indicators based on your recorded simulated transactions."
    >
      <div style={styles.grid}>
        <Stat label="Average risk" value={`${averageRisk.toFixed(1)}%`} icon={BrainCircuit} color="#af52de" />
        <Stat label="High-risk transactions" value={highRisk.length} icon={AlertTriangle} color="#ff9f0a" />
        <Stat label="Under review" value={review.length} icon={Clock} color="#ff9f0a" />
        <Stat label="Blocked" value={blocked.length} icon={ShieldAlert} color="#ff3b30" />
      </div>

      <Section title="Risk assessment" subtitle="Summary of your recorded AI risk outputs." icon={BrainCircuit}>
        {loading ? (
          <p style={styles.muted}>Loading your risk data...</p>
        ) : transactions.length === 0 ? (
          <p style={styles.muted}>No personal transactions yet. Run a simulation to generate your first risk insights.</p>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", margin: "14px 0" }}>
              <span style={styles.muted}>Average recorded risk</span>
              <strong>{averageRisk.toFixed(1)}%</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", margin: "14px 0" }}>
              <span style={styles.muted}>High-risk transactions (70% or above)</span>
              <strong>{highRisk.length}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", margin: "14px 0" }}>
              <span style={styles.muted}>Transactions requiring review</span>
              <strong>{review.length}</strong>
            </div>
            <p style={{ ...styles.muted, fontSize: 12, marginTop: 18 }}>
              These indicators summarize model outputs. They are not a guarantee that a payment is safe or fraudulent.
            </p>
          </>
        )}
      </Section>

      <Section title="Security recommendations" subtitle="Good practices when using payment systems." icon={ShieldCheck}>
        {[
          "Verify recipient details before simulated payments.",
          "Treat unexpected payment requests cautiously.",
          "Review transactions flagged by the model."
        ].map(item => (
          <p key={item} style={{
            ...styles.muted,
            padding: "10px 0",
            borderBottom: "1px solid #f0f0f2"
          }}>
            <CheckCircle2 size={16} color="#34a853" style={{ verticalAlign: "middle", marginRight: 10 }} />
            {item}
          </p>
        ))}
      </Section>
    </Layout>
  );
}
