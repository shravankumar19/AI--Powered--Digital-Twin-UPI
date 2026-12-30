import BrandMark from "./BrandMark";

import {
  LayoutDashboard,
  Network,
  Activity,
  BrainCircuit,
  ShieldCheck,
  FlaskConical,
  Gauge,
  Server,
  Box,
  FileCheck,
  Bell,
  Users,
  Settings,
  Wallet,
  ClipboardList,
  ChevronRight,
  CircleHelp,
  Send,
  ReceiptText,
  ChartNoAxesCombined,
  UserRound,
  LockKeyhole,
  FileBarChart,
  History,
  SlidersHorizontal,
  Siren,
  Radar,
} from "lucide-react";

const adminAnalystMenu = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Digital Twin", icon: Network },
  { name: "Transactions", icon: Activity },
  { name: "Simulator", icon: Activity },
  { name: "AI Intelligence", icon: BrainCircuit },
  { name: "Adversarial Testing", icon: ShieldCheck },
  { name: "Research Studio", icon: FlaskConical },
  { name: "Drift Monitor", icon: Gauge },
  { name: "Resilience Lab", icon: Server },
  { name: "System Observability", icon: Activity },
  { name: "Model Registry", icon: Box },
  { name: "Risk Rules", icon: SlidersHorizontal },
  { name: "Audit & Compliance", icon: FileCheck },
  { name: "Notification Centre", icon: Bell },
  { name: "User Management", icon: Users },
  { name: "Settings & Configuration", icon: Settings },
  { name: "Investigations", icon: ClipboardList },
];

const simulationUserMenu = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "My Account", icon: Wallet },
  { name: "UPI Transaction Simulator", icon: Send },
  { name: "My Transactions", icon: ReceiptText },
  { name: "My AI Risk Insights", icon: BrainCircuit },
  { name: "Transaction Analytics", icon: ChartNoAxesCombined },
  { name: "My Digital Twin", icon: Network },
  { name: "Digital Twin Network", icon: Network },
  { name: "Notification Centre", icon: Bell },
  { name: "My Profile", icon: UserRound },
  { name: "Account Settings", icon: Settings },
  { name: "Security & Privacy", icon: LockKeyhole },
  { name: "Help & Support", icon: CircleHelp },
];

const fraudAnalystMenu = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Digital Twin", icon: Network },
  { name: "Transactions", icon: Activity },
  { name: "AI Intelligence", icon: BrainCircuit },
  { name: "Model Registry", icon: Box },
  { name: "Investigations", icon: ClipboardList },
  { name: "Notification Centre", icon: Bell },
];

const analystToolsMenu = [
  { name: "Alert Triage Centre", icon: Siren },
  { name: "Case Analytics", icon: ChartNoAxesCombined },
  { name: "Fraud Network Explorer", icon: Network },
  { name: "UPI Fraud Campaign Intelligence", icon: Radar },
  { name: "Reports & Exports", icon: FileBarChart },
  { name: "Audit Log", icon: History },
];

const roleMenus = {
  admin: adminAnalystMenu,
  fraud_analyst: fraudAnalystMenu,
  simulation_user: simulationUserMenu,
};

export default function Sidebar({
  activePage,
  setActivePage,
  role = "simulation_user",
}) {
  const normalizedRole = String(role)
    .trim()
    .toLowerCase();

  const visibleMenu =
    roleMenus[normalizedRole] || simulationUserMenu;

  return (
    <aside className={`sidebar${normalizedRole === "fraud_analyst" ? " fraud-analyst-sidebar" : ""}`}>

      {!["fraud_analyst", "admin", "simulation_user"].includes(normalizedRole) && (
        <div className="brand">
          <BrandMark size={46}/>

          <div>
            <h2>DT-UPI</h2>
            <span>Financial Intelligence</span>
          </div>
        </div>
      )}

      <div className="sidebar-section">
        <p className="nav-label">WORKSPACE</p>

        <nav>
          {visibleMenu.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.name;

            return (
              <button
                key={item.name}
                type="button"
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => setActivePage(item.name)}
                aria-current={
                  isActive ? "page" : undefined
                }
              >
                <Icon size={19} strokeWidth={1.9} />

                <span>{item.name}</span>

                {isActive && (
                  <ChevronRight
                    size={15}
                    className="nav-arrow"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {normalizedRole === "fraud_analyst" && (
        <div className="sidebar-section analyst-tools-section">
          <p className="nav-label">ANALYST TOOLS</p>
          <nav>
            {analystToolsMenu.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.name;

              return (
                <button
                  key={item.name}
                  type="button"
                  disabled={item.planned}
                  className={`nav-item ${isActive ? "active" : ""} ${item.planned ? "nav-item-planned" : ""}`}
                  onClick={() => !item.planned && setActivePage(item.name)}
                  aria-disabled={item.planned || undefined}
                  title={item.planned ? "Planned — page will be enabled after implementation" : item.name}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon size={19} strokeWidth={1.9} />
                  <span>{item.name}</span>
                  {isActive && <ChevronRight size={15} className="nav-arrow" />}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {normalizedRole === "fraud_analyst" && (
        <div className="sidebar-section analyst-account-section">
          <p className="nav-label">ACCOUNT & SUPPORT</p>
          <nav>
            {[
              { name: "Analyst Profile", icon: UserRound },
              { name: "Help & Support", icon: CircleHelp },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  className={`nav-item ${isActive ? "active" : ""}`}
                  onClick={() => setActivePage(item.name)}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon size={19} strokeWidth={1.9} />
                  <span>{item.name}</span>
                  {isActive && <ChevronRight size={15} className="nav-arrow" />}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <div className="sidebar-bottom">
        {normalizedRole === "fraud_analyst" ? (
          <div className="fraud-sidebar-footer">
            <div className="fraud-footer-copy">
              <strong>Digital Twin for Fraud Intelligence</strong>
              <span>Fraud Analysis</span>
            </div>
            <span className="fraud-footer-version">v0.1.0</span>
          </div>
        ) : (
          <>
            <div className="sidebar-divider" />
            <div className="sidebar-help">
              <CircleHelp size={17} />
              <span>Fraud Intelligence</span>
            </div>
            <div className="sidebar-version">
              <div className="version-brand">
                <Settings size={15} />
                <span>DT-UPI v0.1.0</span>
              </div>
              <p>Digital Twin for Fraud Intelligence</p>
            </div>
          </>
        )}
      </div>

    </aside>
  );
}
