import { API_BASE as API_BASE } from "../config/api.js";
import {useMemo, useState, useEffect} from "react";
import {
  Settings, Bell, Activity, Palette, Save, RotateCcw,
  CheckCircle, ShieldCheck, Monitor, AlertCircle,
  Sun, Moon, Laptop, SlidersHorizontal, Sparkles,
  Info, Clock3, CircleHelp
} from "lucide-react";
import "./SettingsPage.css";

const STORAGE_KEY = "upi-twin-settings";

const initialSettings = {
  platformName: "UPI TWIN",
  environment: "Development",
  simulationSpeed: "Normal",
  defaultModel: "TAL Adaptive Learning",
  fraudAlerts: true,
  systemAlerts: true,
  modelAlerts: true,
  compactMode: false,
  appearance: "Payment Intelligence",
};

const allowed = {
  environment: ["Development", "Testing", "Production"],
  simulationSpeed: ["Slow", "Normal", "Fast"],
  defaultModel: [
    "TAL Adaptive Learning",
    "Transaction Fraud Detector",
    "Anomaly Detection Model",
  ],
  appearance: ["Payment Intelligence", "Fraud Investigation", "Neural Analytics"],
};

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      return { ...initialSettings };
    }

    const result = { ...initialSettings };
    for (const key of Object.keys(initialSettings)) {
      if (typeof stored[key] === typeof initialSettings[key]) {
        result[key] = stored[key];
      }
    }

    for (const [key, values] of Object.entries(allowed)) {
      if (!values.includes(result[key])) result[key] = initialSettings[key];
    }

    result.platformName =
      typeof result.platformName === "string"
        ? result.platformName.slice(0, 40)
        : initialSettings.platformName;

    return result;
  } catch {
    return { ...initialSettings };
  }
}

function SectionHeading({ icon: Icon, title, description, label }) {
  return (
    <div className="sp-section-heading">
      <div className="sp-section-icon"><Icon size={19} /></div>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {label && <span className="sp-section-label">{label}</span>}
    </div>
  );
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="sp-toggle-row">
      <div className="sp-toggle-copy">
        <strong>{label}</strong>
        <span>{description}</span>
      </div>
      <label className="sp-switch">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-label={label}
        />
        <span className="sp-switch-track" />
      </label>
    </div>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState(loadSettings);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [health, setHealth] = useState({
    loading: true,
    checkedAt: null,
    api: "CHECKING",
    database: "CHECKING",
    model: "CHECKING",
    notifications: "CHECKING",
    details: {},
    error: "",
  });

  const refreshHealth = async () => {
    setHealth((previous) => ({ ...previous, loading: true, error: "" }));

    const base = API_BASE;
    const request = async (path) => {
      const response = await fetch(`${base}${path}`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return response.json();
    };

    const [apiResult, detailResult, notificationResult] = await Promise.allSettled([
      request("/health"),
      request("/observability/health"),
      request("/notifications"),
    ]);

    const apiData = apiResult.status === "fulfilled" ? apiResult.value : null;
    const detailData = detailResult.status === "fulfilled" ? detailResult.value : null;
    const checks = detailData?.services || detailData?.checks || {};

    const statusOf = (value) => {
      const normalized = String(value || "").toUpperCase();
      if (["HEALTHY", "OK", "RUNNING", "READY", "ACTIVE", "ENABLED"].includes(normalized)) return "HEALTHY";
      if (["DEGRADED", "WARNING"].includes(normalized)) return "DEGRADED";
      return "UNAVAILABLE";
    };

    const apiStatus = apiData ? statusOf(apiData.status) : "UNAVAILABLE";
    const dbStatus = detailData
      ? statusOf(checks.database?.status)
      : "UNAVAILABLE";
    const modelStatus = detailData
      ? statusOf(checks.model?.status)
      : "UNAVAILABLE";
    const notificationStatus = notificationResult.status === "fulfilled"
      ? "HEALTHY"
      : "UNAVAILABLE";

    setHealth({
      loading: false,
      checkedAt: new Date().toLocaleString(),
      api: apiStatus,
      database: dbStatus,
      model: modelStatus,
      notifications: notificationStatus,
      details: {
        modelName: detailData?.model_name || apiData?.model || "Not reported",
        overall: detailData?.status || "Not available",
        databaseFile: detailData?.database_file || "Not reported",
        apiError: apiResult.status === "rejected" ? apiResult.reason.message : "",
        detailError: detailResult.status === "rejected" ? detailResult.reason.message : "",
        notificationError: notificationResult.status === "rejected" ? notificationResult.reason.message : "",
      },
      error: apiResult.status === "rejected"
        ? "Backend API could not be reached. Make sure the FastAPI server is running."
        : "",
    });
  };

  useEffect(() => {
    refreshHealth();
  }, []);


  const savedSettings = useMemo(loadSettings, [message]);
  const hasChanges = JSON.stringify(settings) !== JSON.stringify(savedSettings);

  const updateSetting = (key, value) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
    setMessage("");
  };

  const saveSettings = () => {
    const name = settings.platformName.trim();

    if (!name) {
      setMessage("Platform name cannot be empty.");
      setMessageType("error");
      return;
    }

    try {
      const next = { ...settings, platformName: name };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));

      const accountSettings = JSON.parse(
        localStorage.getItem("dtupi-account-settings") || "{}"
      );
      localStorage.setItem(
        "dtupi-account-settings",
        JSON.stringify({ ...accountSettings, appearance: next.appearance })
      );
      window.dispatchEvent(
        new CustomEvent("dtupi:theme-change", { detail: next.appearance })
      );

      setSettings(next);
      setMessage("Your workspace preferences have been saved successfully.");
      setMessageType("success");
    } catch {
      setMessage("Unable to save settings. Check your browser storage permissions.");
      setMessageType("error");
    }
  };

  const resetSettings = () => {
    if (!window.confirm("Restore all Settings & Configuration preferences to their defaults?")) {
      return;
    }

    setSettings({ ...initialSettings });
    setMessage("Default values loaded. Select Save Changes to apply them.");
    setMessageType("success");
  };

  const notificationOptions = [
    {
      key: "fraudAlerts",
      title: "Fraud Alerts",
      description: "Suspicious transaction and risk notifications",
    },
    {
      key: "systemAlerts",
      title: "System Alerts",
      description: "Platform availability and service notifications",
    },
    {
      key: "modelAlerts",
      title: "Model Alerts",
      description: "AI model evaluation and performance notifications",
    },
  ];

  const appearanceOptions = [
    { value: "Payment Intelligence", label: "Payment Intelligence", icon: Monitor },
    { value: "Fraud Investigation", label: "Fraud Investigation", icon: ShieldCheck },
    { value: "Neural Analytics", label: "Neural Analytics", icon: Sparkles },
  ];

  return (
    <main className={`settings-page ${settings.compactMode ? "sp-compact" : ""}`}>
      <header className="sp-header">
        <div>
          <span className="sp-eyebrow"><SlidersHorizontal size={13} /> PLATFORM CONTROL CENTER</span>
          <h1>Settings &amp; Configuration</h1>
          <p>Manage your workspace preferences and demonstration settings.</p>
        </div>
        <div className="sp-header-icon"><Settings size={25} /></div>
      </header>

      <div className="sp-status-banner">
        <div className="sp-status-icon"><ShieldCheck size={20} /></div>
        <div className="sp-status-copy">
          <strong>Workspace Preferences</strong>
          <span>Customize your DT-UPI administrator workspace.</span>
        </div>
        <span className="sp-local-badge"><span /> LOCAL PREFERENCES</span>
      </div>

      <div className="sp-summary">
        <div className="sp-summary-card">
          <span className="sp-summary-icon"><Settings size={17} /></span>
          <div><span>Platform</span><strong>{settings.platformName || "Not configured"}</strong></div>
        </div>
        <div className="sp-summary-card">
          <span className="sp-summary-icon"><Monitor size={17} /></span>
          <div><span>Environment label</span><strong>{settings.environment}</strong></div>
        </div>
        <div className="sp-summary-card">
          <span className="sp-summary-icon"><Activity size={17} /></span>
          <div><span>Simulation speed</span><strong>{settings.simulationSpeed}</strong></div>
        </div>
      </div>

      <div className="sp-section-caption">
        <div><h2>Workspace configuration</h2><p>Update the preferences used by this browser.</p></div>
        <span className={hasChanges ? "sp-dirty" : "sp-clean"}>
          {hasChanges ? "Unsaved changes" : "All changes saved"}
        </span>
      </div>

      <div className="sp-grid">
        <section className="sp-panel">
          <SectionHeading icon={Settings} title="General Settings" description="Basic platform identity and environment label." />
          <div className="sp-field">
            <label htmlFor="sp-platform">Platform Name</label>
            <input
              id="sp-platform"
              value={settings.platformName}
              maxLength={40}
              onChange={(e) => updateSetting("platformName", e.target.value)}
              placeholder="Enter platform name"
            />
            <small>{settings.platformName.length}/40 characters</small>
          </div>
          <div className="sp-field">
            <label htmlFor="sp-environment">Environment Label</label>
            <select id="sp-environment" value={settings.environment} onChange={(e) => updateSetting("environment", e.target.value)}>
              {allowed.environment.map((value) => <option key={value}>{value}</option>)}
            </select>
            <small>This is a display preference. It does not change your actual deployment environment.</small>
          </div>
        </section>

        <section className="sp-panel">
          <SectionHeading
            icon={Palette}
            title="Appearance & Layout"
            description="Use the same visual themes available in Account Settings."
          />
          <div className="sp-field">
            <label>Application Theme</label>
            <div className="sp-theme-options">
              {appearanceOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    type="button"
                    key={option.value}
                    className={`sp-theme-option ${settings.appearance === option.value ? "active" : ""}`}
                    aria-pressed={settings.appearance === option.value}
                    onClick={() => updateSetting("appearance", option.value)}
                  >
                    <Icon size={16} />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
            <small>Theme changes are applied across the application when you select Save Changes.</small>
          </div>
          <Toggle
            label="Compact Mode"
            description="Reduce spacing in Settings panels and controls."
            checked={settings.compactMode}
            onChange={(value) => updateSetting("compactMode", value)}
          />
        </section>

        <section className="sp-panel">
          <SectionHeading icon={Activity} title="Simulation Settings" description="Choose local demonstration preferences." />
          <div className="sp-field">
            <label htmlFor="sp-speed">Simulation Speed</label>
            <select id="sp-speed" value={settings.simulationSpeed} onChange={(e) => updateSetting("simulationSpeed", e.target.value)}>
              {allowed.simulationSpeed.map((value) => <option key={value}>{value}</option>)}
            </select>
            <small>Saved as a preference; it does not change the simulator until explicitly integrated.</small>
          </div>
          <div className="sp-field">
            <label htmlFor="sp-model">Default AI Model Label</label>
            <select id="sp-model" value={settings.defaultModel} onChange={(e) => updateSetting("defaultModel", e.target.value)}>
              {allowed.defaultModel.map((value) => <option key={value}>{value}</option>)}
            </select>
            <small>This selection does not activate or replace a deployed model.</small>
          </div>
          <div className="sp-inline-info"><Info size={16} /><span>Model and simulation settings are preference labels until connected to their respective backend services.</span></div>
        </section>

        <section className="sp-panel">
          <SectionHeading icon={Bell} title="Notification Preferences" description="Choose the notification categories you want enabled." label="3 CONTROLS" />
          {notificationOptions.map((item) => (
            <Toggle
              key={item.key}
              label={item.title}
              description={item.description}
              checked={settings[item.key]}
              onChange={(value) => updateSetting(item.key, value)}
            />
          ))}
          <div className="sp-inline-info"><Info size={16} /><span>These preferences are stored locally. They do not yet change backend notification delivery.</span></div>
        </section>


        <section className="sp-panel sp-health-panel">
          <SectionHeading
            icon={Activity}
            title="System Health & Integrations"
            description="Monitor the actual availability of DT-UPI services."
            label="LIVE DIAGNOSTICS"
          />

          <div className="sp-health-toolbar">
            <span className="sp-health-updated">
              {health.loading ? "Checking system services…" : health.checkedAt ? `Last checked: ${health.checkedAt}` : "Health check not completed"}
            </span>
            <button type="button" className="sp-health-refresh" onClick={refreshHealth} disabled={health.loading}>
              <span className={health.loading ? "sp-refresh-spin" : ""}>↻</span>
              {health.loading ? "Checking" : "Refresh status"}
            </button>
          </div>

          <div className="sp-health-grid">
            {[
              { key: "api", title: "Backend API", description: "FastAPI service availability", value: health.api, icon: "⌘" },
              { key: "database", title: "Database", description: "Application database diagnostics", value: health.database, icon: "▤" },
              { key: "model", title: "AI Fraud Model", description: health.details.modelName || "Model readiness check", value: health.model, icon: "◈" },
              { key: "notifications", title: "Notification Service", description: "Authenticated notification endpoint", value: health.notifications, icon: "♧" },
            ].map((item) => (
              <div className="sp-health-card" key={item.key}>
                <div className="sp-health-card-top">
                  <span className="sp-health-icon">{item.icon}</span>
                  <span className={`sp-health-status sp-health-${item.value.toLowerCase()}`}>
                    <i />
                    {item.value === "HEALTHY" ? "Healthy" : item.value === "DEGRADED" ? "Degraded" : item.value === "CHECKING" ? "Checking" : "Unavailable"}
                  </span>
                </div>
                <strong>{item.title}</strong>
                <span className="sp-health-description">{item.description}</span>
              </div>
            ))}
          </div>

          <div className="sp-health-overview">
            <div>
              <span className="sp-health-overview-label">Overall diagnostics</span>
              <strong>{health.loading ? "Checking services" : health.details.overall || "Partially reported"}</strong>
            </div>
            <div>
              <span className="sp-health-overview-label">Active AI model</span>
              <strong>{health.details.modelName || "Not reported"}</strong>
            </div>
            <div>
              <span className="sp-health-overview-label">Database file</span>
              <strong>{health.details.databaseFile || "Not reported"}</strong>
            </div>
          </div>

          {health.error && <div className="sp-health-notice sp-health-error">{health.error}</div>}
          {!health.loading && (health.details.detailError || health.details.notificationError) && (
            <div className="sp-health-notice">
              Some detailed checks could not be completed. A login/session or permission issue may prevent those checks; unavailable does not necessarily mean the service itself is down.
              {health.details.detailError && <p>Diagnostics: {health.details.detailError}</p>}
              {health.details.notificationError && <p>Notifications: {health.details.notificationError}</p>}
            </div>
          )}

          <div className="sp-inline-info">
            <Info size={16} />
            <span>Statuses are based on live backend responses. Notification status confirms endpoint access, not delivery to an external device. Refresh to run the checks again.</span>
          </div>
        </section>

      </div>

      <section className="sp-save-bar">
        <div className="sp-save-hint">
          <Clock3 size={16} />
          <span>{hasChanges ? "You have changes waiting to be saved." : "Your current preferences are up to date."}</span>
        </div>
        <div className="sp-actions">
          <button type="button" className="sp-reset-btn" onClick={resetSettings}>
            <RotateCcw size={16} /> Reset Defaults
          </button>
          <button type="button" className="sp-save-btn" onClick={saveSettings} disabled={!hasChanges}>
            <Save size={16} /> Save Changes
          </button>
        </div>
      </section>

      {message && (
        <div className={`sp-feedback ${messageType}`} role="status">
          {messageType === "success" ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{message}</span>
        </div>
      )}

      <footer className="sp-footer-note">
        <ShieldCheck size={18} />
        <p><strong>Configuration &amp; security notice</strong><span>Preferences are stored in this browser only. They do not modify authentication, account permissions, backend services, financial records, production infrastructure or deployed AI models.</span></p>
        <CircleHelp size={17} className="sp-footer-help" />
      </footer>
    </main>
  );
}
