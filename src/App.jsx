import { API_BASE as API_BASE } from "./config/api.js";
import { Activity, ArrowUpRight, BrainCircuit, RefreshCw, ShieldCheck, Wallet, Sparkles, Send } from "lucide-react";
import "./pages/PersonalDashboard.css";

import { useEffect, useRef, useState } from "react";

import Auth from "./Auth.jsx";
import Introduction from "./pages/Introduction.jsx";

import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";

import Dashboard from "./pages/Dashboard.jsx";
import CaseAnalytics from "./pages/CaseAnalytics.jsx";
import ReportsExports from "./pages/ReportsExports.jsx";
import AuditLog from "./pages/AuditLog.jsx";
import RiskRules from "./pages/RiskRules.jsx";
import Investigations from "./pages/Investigations.jsx";
import AlertTriageCentre from "./pages/AlertTriageCentre.jsx";
import FraudNetworkExplorer from "./pages/FraudNetworkExplorer.jsx";
import UPIFraudCampaignIntelligence from "./pages/UPIFraudCampaignIntelligence.jsx";

import DigitalTwin from "./pages/DigitalTwin.jsx";
import Transactions from "./pages/Transactions.jsx";
import AIIntelligence from "./pages/AIIntelligence.jsx";
import Simulator from "./pages/Simulator.jsx";
import AdversarialTesting from "./pages/AdversarialTesting.jsx";
import DriftMonitor from "./pages/DriftMonitor.jsx";
import ResilienceLab from "./pages/ResilienceLab.jsx";
import ResearchStudio from "./pages/ResearchStudio.jsx";
import Observability from "./pages/Observability.jsx";
import ModelRegistry from "./pages/ModelRegistry.jsx";
import AuditCompliance from "./pages/AuditCompliance.jsx";
import UserManagement from "./pages/UserManagement.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import NotificationCentre from "./pages/NotificationCentre.jsx";
import MyTransactions from "./pages/MyTransactions.jsx";
import PersonalWorkspacePages from "./pages/PersonalWorkspacePages.jsx";
import MyAIRiskInsights from "./pages/MyAIRiskInsights.jsx";
import SimulationDashboard from "./pages/SimulationDashboard.jsx";
import MyProfile from "./pages/MyProfile.jsx";
import AccountSettings from "./pages/AccountSettings.jsx";
import MyAccount from "./pages/MyAccount.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import AnalystHelpSupport from "./pages/AnalystHelpSupport.jsx";

import { NotificationProvider } from "./NotificationContext.jsx";

import "./App.css";



// Application pages
const pages = {
  Overview: Dashboard,
  "Digital Twin": DigitalTwin,
  Transactions,
  "AI Intelligence": AIIntelligence,
  Simulator,
  "Adversarial Testing": AdversarialTesting,
  "Drift Monitor": DriftMonitor,
  "Resilience Lab": ResilienceLab,
  "Research Studio": ResearchStudio,
  "System Observability": Observability,
  "Model Registry": ModelRegistry,
  "Audit & Compliance": AuditCompliance,
  "User Management": UserManagement,
  "Settings & Configuration": SettingsPage,
  "Notification Centre": NotificationCentre,
  "My Transactions": MyTransactions,
  "Investigations": Investigations,
  "Alert Triage Centre": AlertTriageCentre,
  "Fraud Network Explorer": FraudNetworkExplorer,
  "UPI Fraud Campaign Intelligence": UPIFraudCampaignIntelligence,
  "Analyst Profile": ProfilePage,
  "Case Analytics": CaseAnalytics,
  "Reports & Exports": ReportsExports,
  "Audit Log": AuditLog,
  "Risk Rules": RiskRules,
  "Help & Support": AnalystHelpSupport,
};

// Role-based page permissions
const allowedPages = {
  admin: Object.keys(pages).filter((page) => !["Alert Triage Centre", "UPI Fraud Campaign Intelligence"].includes(page)),

  fraud_analyst: [
    "Overview",
    "Digital Twin",
    "Transactions",
    "AI Intelligence",
    "Model Registry",
    "Investigations",
    "Notification Centre",
    "Alert Triage Centre",
    "Fraud Network Explorer",
    "UPI Fraud Campaign Intelligence",
    "Analyst Profile",
    "Case Analytics",
    "Reports & Exports",
    "Audit Log",
    "Risk Rules",
    "Help & Support",
  ],

  simulation_user: [
    "Overview",
    "My Account",
    "UPI Transaction Simulator",
    "My Transactions",
    "My AI Risk Insights",
    "Transaction Analytics",
    "My Digital Twin",
    "Digital Twin Network",
    "Notification Centre",
    "My Profile",
    "Account Settings",
    "Security & Privacy",
    "Help & Support",
  ],
};

function getAllowedPages(role) {
  return allowedPages[role] || allowedPages.simulation_user;
}

function getRoleLabel(role) {
  const labels = {
    admin: "System Administrator",
    fraud_analyst: "Fraud Intelligence Analyst",
    simulation_user: "Simulation User",
  };

  return labels[role] || "Simulation User";
}

// Personal workspace


function PersonalWorkspace({ user }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE}/my/transactions`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(response.status === 401
          ? "Your session has expired. Please sign in again."
          : "Unable to load your transaction activity.");
      }
      const data = await response.json();
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
    } catch (err) {
      setError(err.message || "Could not connect to DT-UPI.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDashboard(); }, []);

  const approved = transactions.filter(t => String(t.decision || "").toUpperCase() === "APPROVE").length;
  const review = transactions.filter(t => String(t.decision || "").toUpperCase() === "REVIEW").length;
  const blocked = transactions.filter(t => String(t.decision || "").toUpperCase() === "BLOCK").length;
  const totalValue = transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const averageRisk = transactions.length
    ? transactions.reduce((sum, t) => sum + Number(t.risk_percentage || 0), 0) / transactions.length
    : 0;

  const money = value => "₹" + Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

  const chartItems = [...transactions].slice(0, 7).reverse();
  const maxAmount = Math.max(1, ...chartItems.map(t => Number(t.amount || 0)));
  const days = chartItems.map((t, i) => {
    const date = new Date(t.timestamp);
    return Number.isNaN(date.getTime()) ? `#${i + 1}` :
      date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  });

  const firstName = (user?.full_name || "there").trim().split(/\s+/)[0];

  return (
    <main className="dt-dashboard">
      <div className="dt-dash-inner">
        <header className="dt-dash-heading">
          <div>
            <div className="dt-eyebrow"><span className="dt-live-dot"/> YOUR PERSONAL FINANCIAL SPACE</div>
            <h1>Good to see you, {firstName}.</h1>
            <p>Your personal UPI simulation and financial intelligence workspace.</p>
          </div>
          <button className="dt-refresh" onClick={loadDashboard} disabled={loading}>
            <RefreshCw size={15} className={loading ? "dt-loading" : ""}/>
            {loading ? "Updating" : "Refresh"}
          </button>
        </header>

        <section className="dt-hero">
          <div className="dt-hero-copy">
            <div className="dt-hero-kicker"><Sparkles size={14}/> DT-UPI PERSONAL INTELLIGENCE</div>
            <h2>
              <span>Your payments.</span>{" "}
              <span>Your digital</span>{" "}
              <span>twin.</span>
            </h2>
            <p>
              Simulate transactions, understand AI risk predictions and explore
              your financial behaviour in a safe research environment.
            </p>
            <div className="dt-hero-actions">
              <button className="dt-primary-action" onClick={() => window.dispatchEvent(new CustomEvent("dtupi:navigate", { detail: "UPI Transaction Simulator" }))}>
                <Send size={14}/> Simulate a transaction <ArrowUpRight size={14}/>
              </button>
              <button className="dt-secondary-action" onClick={() => window.dispatchEvent(new CustomEvent("dtupi:navigate", { detail: "My Digital Twin" }))}>
                <BrainCircuit size={15}/> Explore AI intelligence
              </button>
            </div>
          </div>
          <div className="dt-hero-art" aria-hidden="true">
            <div className="dt-hero-orbit"/>
            <div className="dt-hero-core">
              <div className="dt-brand-mark" style={{"--brand-size":"75px"}}>
                <svg viewBox="0 0 64 64">
                  <defs><linearGradient id="dtHeroGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#83d7ff"/><stop offset="100%" stopColor="#1746d5"/></linearGradient></defs>
                  <rect x="5" y="5" width="54" height="54" rx="18" fill="url(#dtHeroGradient)"/>
                  <rect x="17" y="17" width="30" height="23" rx="6" fill="none" stroke="white" strokeWidth="2.7"/>
                  <path d="M22 24h20M22 32h10M25 47l7 5 8-5" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
                  <circle cx="47" cy="17" r="4" fill="#c5ffdc"/>
                </svg>
              </div>
            </div>
            <div className="dt-float-tag one"><ShieldCheck size={13}/> Protected simulation</div>
            <div className="dt-float-tag two"><BrainCircuit size={13}/> AI intelligence</div>
          </div>
        </section>

        {error && <div className="dt-error">{error} <button onClick={loadDashboard}>Try again</button></div>}

        <section className="dt-stat-grid">
          <article className="dt-stat-card" style={{animationDelay:".12s"}}>
            <div className="dt-stat-top"><span>Total transactions</span><span className="dt-stat-icon"><Activity size={17}/></span></div>
            <strong>{loading ? "—" : transactions.length.toLocaleString("en-IN")}</strong>
            <small>Recorded simulation activity</small>
          </article>
          <article className="dt-stat-card" style={{animationDelay:".2s"}}>
            <div className="dt-stat-top"><span>Total simulated value</span><span className="dt-stat-icon"><Wallet size={17}/></span></div>
            <strong>{loading ? "—" : money(totalValue)}</strong>
            <small>Not real money transferred</small>
          </article>
          <article className="dt-stat-card" style={{animationDelay:".28s"}}>
            <div className="dt-stat-top"><span>Average AI risk</span><span className="dt-stat-icon"><Activity size={17}/></span></div>
            <strong>{loading ? "—" : `${averageRisk.toFixed(2)}%`}</strong>
            <small>Across your recorded transactions</small>
          </article>
          <article className="dt-stat-card" style={{animationDelay:".36s"}}>
            <div className="dt-stat-top"><span>Approved</span><span className="dt-stat-icon"><ShieldCheck size={17}/></span></div>
            <strong>{loading ? "—" : approved.toLocaleString("en-IN")}</strong>
            <small>{review} under review · {blocked} blocked</small>
          </article>
        </section>

        <section className="dt-dash-lower">
          <article className="dt-panel">
            <div className="dt-panel-head">
              <div><h3>Transaction activity</h3><p>Your latest seven recorded transactions by amount</p></div>
              <span className="dt-panel-chip">PERSONAL ACTIVITY</span>
            </div>
            <div className="dt-activity-chart">
              {loading ? <div className="dt-empty-chart">Loading transaction activity…</div> :
                chartItems.length === 0 ? <div className="dt-empty-chart">Your activity chart will appear here after your first simulation.</div> :
                chartItems.map((tx, i) => (
                  <div className="dt-chart-column" key={tx.transaction_id || i}>
                    <div className="dt-chart-bar" title={money(tx.amount)} style={{height:`${Math.max(7, Number(tx.amount || 0) / maxAmount * 100)}%`, animationDelay:`${i * .08}s`}}/>
                    <span className="dt-chart-day">{days[i]}</span>
                  </div>
                ))
              }
            </div>
            <div className="dt-notice">
              <ShieldCheck size={13} style={{verticalAlign:"middle",marginRight:6}}/>
              DT-UPI is a research simulation. These records do not represent real UPI transfers.
            </div>
          </article>

          <article className="dt-panel">
            <div className="dt-panel-head">
              <div><h3>Recent activity</h3><p>Your latest recorded transactions</p></div>
              <span className="dt-panel-chip">{transactions.length} RECORDS</span>
            </div>
            <div className="dt-recent-list">
              {loading ? <div className="dt-empty-chart">Loading recent activity…</div> :
                transactions.length === 0 ? <div className="dt-empty-chart">No transactions yet. Run your first simulation to see it here.</div> :
                transactions.slice(0, 4).map((tx, i) => {
                  const decision = String(tx.decision || "UNKNOWN").toUpperCase();
                  const date = new Date(tx.timestamp);
                  const dateLabel = Number.isNaN(date.getTime()) ? "Recorded transaction" : date.toLocaleString("en-IN", {day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
                  return (
                    <div className="dt-recent-item" key={tx.transaction_id || i}>
                      <span className="dt-merchant-icon"><Wallet size={16}/></span>
                      <div className="dt-recent-info">
                        <strong>{tx.merchant || "Unknown merchant"}</strong>
                        <small>{dateLabel}</small>
                        <span className={`dt-decision ${decision.toLowerCase()}`}>{decision}</span>
                      </div>
                      <span className="dt-recent-amount">{money(tx.amount)}</span>
                    </div>
                  );
                })
              }
            </div>
          </article>
        </section>
        <footer className="dt-footer">DT-UPI · Financial transaction intelligence · Research simulation environment</footer>
      </div>
    </main>
  );
}


// Simulation user pages
function SimulationUserPage({ page, user, onUserUpdated }) {
  switch (page) {
    case "Digital Twin Network":
      return <DigitalTwin currentUser={user} />;

    case "UPI Transaction Simulator":
      return <Simulator />;

    case "My Transactions":
      return <MyTransactions />;

    case "My AI Risk Insights":
      return <MyAIRiskInsights />;

    case "Transaction Analytics":
    case "My Digital Twin":
    case "Security & Privacy":
    case "Help & Support":
      return <PersonalWorkspacePages page={page} user={user} />;

    case "Notification Centre":
      return <NotificationCentre />;

    case "My Profile":
      return <MyProfile user={user} />;

    case "My Account":
      return <MyAccount user={user} />;

    case "Account Settings":
      return <AccountSettings user={user} />;

    default:
      return <PersonalWorkspace user={user} />;
  }
}

// Main application
function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activePage, setActivePage] = useState("Overview");
  const [fullScreenReport, setFullScreenReport] = useState(false);

  const [appTheme, setAppTheme] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("dtupi-account-settings") || "{}").appearance;
      return ["Payment Intelligence", "Fraud Investigation", "Neural Analytics"].includes(saved)
        ? saved : "Payment Intelligence";
    } catch {
      return "Fraud Investigation";
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = appTheme === "Payment Intelligence" ? "light" : "dark";
    root.dataset.projectTheme =
      appTheme === "Neural Analytics" ? "neural" :
      appTheme === "Payment Intelligence" ? "payment" : "fraud";

    const syncTheme = (event) => {
      const allowed = ["Payment Intelligence", "Fraud Investigation", "Neural Analytics"];
      setAppTheme(allowed.includes(event.detail) ? event.detail : "Fraud Investigation");
    };

    window.addEventListener("dtupi:theme-change", syncTheme);
    return () => window.removeEventListener("dtupi:theme-change", syncTheme);
  }, [appTheme]);

  // Simulation users have independent appearance preferences.
  useEffect(() => {
    const allowed = ["Payment Intelligence", "Fraud Investigation", "Neural Analytics"];

    if (currentUser?.role === "simulation_user" && currentUser.id != null) {
      try {
        const saved = JSON.parse(
          localStorage.getItem(`dtupi-account-settings:${currentUser.id}`) || "{}"
        ).appearance;
        setAppTheme(allowed.includes(saved) ? saved : "Payment Intelligence");
      } catch {
        setAppTheme("Payment Intelligence");
      }
      return;
    }

    if (!currentUser && !checkingSession) {
      try {
        const saved = JSON.parse(
          localStorage.getItem("dtupi-account-settings") || "{}"
        ).appearance;
        setAppTheme(allowed.includes(saved) ? saved : "Payment Intelligence");
      } catch {
        setAppTheme("Payment Intelligence");
      }
    }
  }, [currentUser?.id, currentUser?.role, checkingSession]);

  useEffect(() => {
    const navigate = (event) => {
      const detail = event.detail;
      if (typeof detail === "string") {
        setActivePage(detail);
        return;
      }
      if (detail && typeof detail === "object" && typeof detail.page === "string") {
        if (detail.page === "Investigations" && detail.caseId !== undefined) {
          sessionStorage.setItem("dtupi_selected_investigation_case", String(detail.caseId));
        }
        setActivePage(detail.page);
      }
    };
    window.addEventListener("dtupi:navigate", navigate);
    return () => window.removeEventListener("dtupi:navigate", navigate);
  }, []);
  const [loggingOut, setLoggingOut] = useState(false);

  const authRequestId = useRef(0);

  // Restore authenticated session
  useEffect(() => {
    let mounted = true;
    const requestId = ++authRequestId.current;

    async function restoreSession() {
      try {
        const response = await fetch(`${API_BASE}/auth/me`, {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        });

        if (!mounted || requestId !== authRequestId.current) return;

        if (!response.ok) {
          setCurrentUser(null);
          return;
        }

        const user = await response.json();

        if (mounted && requestId === authRequestId.current) {
          setCurrentUser(user);
          setActivePage("Overview");
        }
      } catch (error) {
        console.error("Session restoration failed:", error);

        if (mounted && requestId === authRequestId.current) {
          setCurrentUser(null);
        }
      } finally {
        if (mounted && requestId === authRequestId.current) {
          setCheckingSession(false);
        }
      }
    }

    restoreSession();

    return () => {
      mounted = false;
    };
  }, []);

  // Receive login event
  useEffect(() => {
    function handleLogin(event) {
      const loggedInUser = event.detail?.user || event.detail;

      if (!loggedInUser || !loggedInUser.role) {
        console.error("Invalid login event:", event.detail);
        return;
      }

      authRequestId.current += 1;

      setCurrentUser(loggedInUser);
      setActivePage("Overview");
      setCheckingSession(false);
    }

    window.addEventListener("dtupi:login", handleLogin);

    return () => {
      window.removeEventListener("dtupi:login", handleLogin);
    };
  }, []);

  // Logout
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      const response = await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Unable to log out. Please try again.");
      }

      authRequestId.current += 1;

      setCurrentUser(null);
      setActivePage("Overview");
    } catch (error) {
      console.error("Logout failed:", error);
      alert(error.message || "Logout failed.");
    } finally {
      setLoggingOut(false);
    }
  }

  // Session loading screen
  if (checkingSession) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f5f7fc",
          color: "#3159bd",
          fontSize: "16px",
          fontWeight: 600,
        }}
      >
        Checking your secure session...
      </div>
    );
  }

  // Authentication screen
  if (!currentUser) {
    return showAuth
      ? <Auth />
      : <Introduction onEnter={() => setShowAuth(true)} />;
  }

  const role = String(currentUser.role || "simulation_user")
    .trim()
    .toLowerCase();

  const rolePages = getAllowedPages(role);

  const safeActivePage = rolePages.includes(activePage)
    ? activePage
    : "Overview";

  const isNormalUser = role === "simulation_user";

  const CurrentPage = pages[safeActivePage] || Dashboard;

  return (
    <div className={`app${fullScreenReport ? " app-fullscreen-report" : ""}`}>
      {!fullScreenReport && (
        <Topbar
          activePage={safeActivePage}
          currentUser={currentUser}
          availablePages={rolePages}
          onNavigate={(page) => {
            if (rolePages.includes(page)) {
              setActivePage(page);
            }
          }}
          onLogout={handleLogout}
          loggingOut={loggingOut}
        />
      )}

      <div className="app-body">
        {!fullScreenReport && (
          <Sidebar
            activePage={safeActivePage}
            setActivePage={(page) => {
              if (rolePages.includes(page)) {
                setActivePage(page);
              }
            }}
            role={role}
          />
        )}

        <main className={`main${fullScreenReport ? " main-fullscreen-report" : ""}`}>
          {isNormalUser ? (
            safeActivePage === "Overview" ? (
              <SimulationDashboard
                user={currentUser}
                onNavigate={setActivePage}
              />
            ) : (
              <SimulationUserPage
                page={safeActivePage}
                user={currentUser}
                onUserUpdated={(updatedUser) => setCurrentUser(previous => ({ ...previous, ...updatedUser }))}
              />
            )
          ) : (
            <CurrentPage currentUser={currentUser} onFullScreenChange={setFullScreenReport} />
          )}
        </main>
      </div>
    </div>
  );
}

// Root component
function Root() {
  return (
    <NotificationProvider>
      <App />
    </NotificationProvider>
  );
}

export default Root;
