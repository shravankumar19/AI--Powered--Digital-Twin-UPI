import { useState } from "react";
import {
  Settings, Bell, ShieldCheck, Palette,
  Save, RotateCcw, CheckCircle2, Info
} from "lucide-react";

const defaults = {
  appearance: "Fraud Investigation",
  emailAlerts: true,
  transactionAlerts: true,
  fraudAlerts: true,
  behaviourAlerts: true,
  monthlySummary: true,
  productUpdates: false,
  maskAmounts: false,
  analyticsConsent: true,
};

const sections = [
  {
    title: "Notification preferences",
    description: "Choose which personal account notifications you want to receive.",
    icon: Bell,
    options: [
      ["transactionAlerts", "Transaction alerts", "Updates when a simulated transaction is processed."],
      ["fraudAlerts", "Fraud risk alerts", "Alerts when a transaction receives a high-risk assessment."],
      ["behaviourAlerts", "Behavioural alerts", "Updates about unusual changes in your transaction behaviour."],
      ["emailAlerts", "Email notifications", "Preference for receiving account notifications by email."],
      ["monthlySummary", "Monthly activity summary", "A monthly overview of your simulated financial activity."],
      ["productUpdates", "Platform updates", "Information about new DT-UPI features."],
    ],
  },
  {
    title: "Privacy preferences",
    description: "Control how personal information is displayed in your workspace.",
    icon: ShieldCheck,
    options: [
      ["maskAmounts", "Mask transaction amounts", "Hide displayed transaction amounts where supported."],
      ["analyticsConsent", "Personal analytics", "Allow your workspace to display insights based on your transaction history."],
    ],
  },
];

export default function AccountSettings() {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("dtupi-account-settings") || "{}");
      return { ...defaults, ...saved };
    } catch {
      return { ...defaults };
    }
  });

  const [message, setMessage] = useState("");

  const update = (key, value) => {
    setSettings(previous => ({ ...previous, [key]: value }));
    if (key === "appearance") {
      try {
        const saved = JSON.parse(localStorage.getItem("dtupi-account-settings") || "{}");
        localStorage.setItem("dtupi-account-settings", JSON.stringify({ ...defaults, ...saved, appearance: value }));
      } catch {}
      window.dispatchEvent(new CustomEvent("dtupi:theme-change", { detail: value }));
    }
    setMessage("");
  };

  const save = () => {
    try {
      localStorage.setItem("dtupi-account-settings", JSON.stringify(settings));
      window.dispatchEvent(new CustomEvent("dtupi:theme-change", { detail: settings.appearance }));
      setMessage("Preferences saved successfully.");
    } catch {
      setMessage("Unable to save preferences. Check your browser storage.");
    }
  };

  const reset = () => {
    if (!window.confirm("Reset your account preferences to their defaults?")) return;
    setSettings({ ...defaults });
    localStorage.removeItem("dtupi-account-settings");
    window.dispatchEvent(new CustomEvent("dtupi:theme-change", { detail: "Fraud Investigation" }));
    setMessage("Default preferences restored.");
  };

  const card = {
    background: "#fff",
    border: "1px solid #e6eaf0",
    borderRadius: 17,
    padding: 23,
    boxShadow: "0 3px 14px rgba(20,35,60,0.035)",
  };

  const toggle = (key, title, description) => (
    <div key={key} style={{
      display: "flex", justifyContent: "space-between",
      alignItems: "center", gap: 15, padding: "15px 0",
      borderBottom: "1px solid #f0f2f5",
    }}>
      <div>
        <strong style={{ fontSize: 13, color: "#26364d" }}>{title}</strong>
        <p style={{ margin: "5px 0 0", color: "#8994a5", fontSize: 12, lineHeight: 1.5 }}>
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={settings[key]}
        aria-label={title}
        onClick={() => update(key, !settings[key])}
        style={{
          width: 46, height: 26, border: 0, borderRadius: 20,
          padding: 3, cursor: "pointer", flexShrink: 0,
          background: settings[key] ? "#1677e8" : "#cbd2dc",
          transition: "background .2s",
        }}
      >
        <span style={{
          display: "block", width: 20, height: 20,
          borderRadius: "50%", background: "#fff",
          transform: settings[key] ? "translateX(20px)" : "translateX(0)",
          transition: "transform .2s",
        }} />
      </button>
    </div>
  );

  return (
    <div className="account-settings-root" style={{ padding: 30, minHeight: "calc(100vh - 100px)", background: "#f5f7fb" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ color: "#3478d4", fontSize: 11, fontWeight: 800, letterSpacing: 2, marginBottom: 10 }}>
          ACCOUNT PREFERENCES
        </div>
        <h1 style={{ color: "#1c2940", fontSize: 30, letterSpacing: -1, margin: "0 0 8px" }}>
          Account Settings
        </h1>
        <p style={{ color: "#7b8798", margin: "0 0 25px", lineHeight: 1.6 }}>
          Manage your notifications and privacy preferences.
        </p>

        <section style={{ ...card, marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 13, alignItems: "center", marginBottom: 16 }}>
            <div style={{ width: 43, height: 43, borderRadius: 13, background: "#edf4ff", color: "#1677e8", display: "grid", placeItems: "center" }}>
              <Palette size={21} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>Application theme</h3>
              <p style={{ color: "#8994a5", fontSize: 12, margin: "5px 0 0" }}>
                Choose the visual theme for your DT-UPI workspace.
              </p>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
            {[
              ["Payment Intelligence", "Clean light workspace"],
              ["Fraud Investigation", "Dark investigation workspace"],
              ["Neural Analytics", "Neural-inspired workspace"],
            ].map(([value, description]) => (
              <button
                key={value}
                type="button"
                aria-pressed={settings.appearance === value}
                onClick={() => update("appearance", value)}
                style={{
                  padding: "15px 13px",
                  textAlign: "left",
                  borderRadius: 12,
                  border: settings.appearance === value ? "2px solid #1677e8" : "1px solid #e2e8f0",
                  background: settings.appearance === value ? "#eff6ff" : "#fff",
                  color: "#26364d",
                  cursor: "pointer",
                }}
              >
                <strong style={{ display: "block", fontSize: 13 }}>{value}</strong>
                <span style={{ display: "block", marginTop: 6, fontSize: 11, color: "#8994a5" }}>
                  {description}
                </span>
                {settings.appearance === value && (
                  <span style={{ display: "block", marginTop: 9, color: "#1677e8", fontSize: 11, fontWeight: 700 }}>
                    ACTIVE THEME
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        {sections.map(section => {
          const Icon = section.icon;
          return (
            <section key={section.title} style={{ ...card, marginBottom: 20 }}>
              <div style={{ display: "flex", gap: 13, alignItems: "center", marginBottom: 8 }}>
                <div style={{ width: 43, height: 43, borderRadius: 13, background: "#edf4ff", color: "#1677e8", display: "grid", placeItems: "center" }}>
                  <Icon size={21} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>{section.title}</h3>
                  <p style={{ color: "#8994a5", fontSize: 12, margin: "5px 0 0" }}>{section.description}</p>
                </div>
              </div>
              {section.options.map(option => toggle(...option))}
            </section>
          );
        })}

        <div style={{ ...card, background: "#f0f6ff", borderColor: "#dfebff", display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 20 }}>
          <Info size={19} color="#3478d4" />
          <p style={{ color: "#526b8d", fontSize: 12, lineHeight: 1.6, margin: 0 }}>
            These are personal workspace preferences stored in this browser. They do not change your account permissions, backend security controls or actual email delivery settings.
          </p>
        </div>

        {message && (
          <p role="status" style={{ color: "#218653", fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
            <CheckCircle2 size={17} /> {message}
          </p>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "flex-end" }}>
          <button onClick={reset} style={secondaryButton}>
            <RotateCcw size={16} /> Reset defaults
          </button>
          <button onClick={save} style={primaryButton}>
            <Save size={16} /> Save preferences
          </button>
        </div>
      </div>
    </div>
  );
}

const fieldStyle = {
  padding: "12px 13px", border: "1px solid #dfe4ec",
  borderRadius: 10, background: "#fff", color: "#26364d",
  fontSize: 13, outlineColor: "#1677e8",
};

const primaryButton = {
  display: "flex", alignItems: "center", gap: 8,
  padding: "12px 18px", border: 0, borderRadius: 11,
  background: "#1677e8", color: "#fff", fontWeight: 700,
  cursor: "pointer",
};

const secondaryButton = {
  display: "flex", alignItems: "center", gap: 8,
  padding: "12px 18px", border: "1px solid #dfe4ec",
  borderRadius: 11, background: "#fff", color: "#526176",
  fontWeight: 650, cursor: "pointer",
};
