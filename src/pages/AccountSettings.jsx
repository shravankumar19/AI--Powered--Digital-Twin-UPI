import { useEffect, useMemo, useState } from "react";
import {
  Palette, Bell, ShieldCheck, Info, Check, Save, RotateCcw,
  Sun, ShieldAlert, Sparkles, CheckCircle2
} from "lucide-react";
import "./AccountSettings.css";

const STORAGE_KEY = "dtupi-account-settings";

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

const themeOptions = [
  {
    value: "Payment Intelligence",
    description: "Clean, light workspace",
    kind: "payment",
    icon: Sun,
  },
  {
    value: "Fraud Investigation",
    description: "Dark, focused workspace",
    kind: "fraud",
    icon: ShieldAlert,
  },
  {
    value: "Neural Analytics",
    description: "Neural-inspired workspace",
    kind: "neural",
    icon: Sparkles,
  },
];

const notificationGroups = [
  {
    label: "Alerts",
    options: [
      ["transactionAlerts", "Transaction alerts", "Get a message when a simulated transaction is processed."],
      ["fraudAlerts", "Fraud risk alerts", "Get a message when a transaction is rated high risk."],
      ["behaviourAlerts", "Behavioural alerts", "Get a message about unusual changes in your transaction behaviour."],
    ],
  },
  {
    label: "Updates",
    options: [
      ["emailAlerts", "Email notifications", "Preference for receiving account notifications by email."],
      ["monthlySummary", "Monthly activity summary", "A monthly overview of your simulated financial activity."],
      ["productUpdates", "Platform updates", "News about new DT-UPI features."],
    ],
  },
];

const privacyOptions = [
  ["maskAmounts", "Mask transaction amounts", "Hide amounts on screens where supported, such as ••••••."],
  ["analyticsConsent", "Personal analytics", "Show insights based on your own transaction history."],
];

function readSettings(storageKey) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      return { ...defaults };
    }
    return {
      ...defaults,
      ...stored,
      appearance: themeOptions.some(t => t.value === stored.appearance)
        ? stored.appearance
        : defaults.appearance,
    };
  } catch {
    return { ...defaults };
  }
}

function sameSettings(a, b) {
  return Object.keys(defaults).every(key => a[key] === b[key]);
}

function ThemePreview({ kind }) {
  return (
    <div className={`as-preview as-preview-${kind}`} aria-hidden="true">
      <span className="as-preview-bar" />
      <div className="as-preview-row"><i /><i /></div>
      <div className="as-preview-row"><i /><i /></div>
    </div>
  );
}

function SettingSwitch({ settingKey, title, description, value, onChange }) {
  return (
    <div className="as-setting-row">
      <div className="as-setting-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      <div className="as-switch-control">
        <span className={`as-switch-state ${value ? "is-on" : "is-off"}`}>
          {value ? "On" : "Off"}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={value}
          aria-label={title}
          className={`as-switch ${value ? "is-on" : ""}`}
          onClick={() => onChange(settingKey, !value)}
        >
          <span />
        </button>
      </div>
    </div>
  );
}

export default function AccountSettings({ user }) {
  const storageKey = `${STORAGE_KEY}:${user?.id ?? "unknown"}`;
  const [settings, setSettings] = useState(() => readSettings(storageKey));
  const [savedSettings, setSavedSettings] = useState(() => readSettings(storageKey));
  const [toast, setToast] = useState("");

  useEffect(() => {
    const next = readSettings(storageKey);
    setSettings(next);
    setSavedSettings(next);
    setToast("");
  }, [storageKey]);

  const dirty = useMemo(
    () => !sameSettings(settings, savedSettings),
    [settings, savedSettings]
  );

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const update = (key, value) => {
    setSettings(previous => ({ ...previous, [key]: value }));
    setToast("");
  };

  const save = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
      setSavedSettings({ ...settings });
      window.dispatchEvent(
        new CustomEvent("dtupi:theme-change", { detail: settings.appearance })
      );
      setToast("Preferences saved successfully.");
    } catch {
      setToast("Unable to save. Check your browser storage permissions.");
    }
  };

  const reset = () => {
    setSettings({ ...defaults });
    setToast("");
  };

  return (
    <main className="account-settings-root">
      <div className="as-content">
        <header className="as-heading">
          <span className="as-eyebrow"><i /> ACCOUNT PREFERENCES</span>
          <h1>Account Settings</h1>
          <p>Customise your workspace theme, notifications and privacy.</p>
        </header>

        <div className="as-info">
          <span className="as-info-icon"><Info size={17} /></span>
          <p>
            These preferences are saved in this browser. They don't change
            your account permissions, backend security controls or email
            delivery settings.
          </p>
        </div>

        <section className="as-card as-theme-card">
          <div className="as-card-heading">
            <span className="as-icon as-icon-violet"><Palette size={20} /></span>
            <div>
              <h2>Application theme</h2>
              <p>Choose how your DT-UPI workspace looks.</p>
            </div>
          </div>

          <div className="as-themes" role="radiogroup" aria-label="Application theme">
            {themeOptions.map(option => {
              const Icon = option.icon;
              const selected = settings.appearance === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`as-theme-option ${selected ? "selected" : ""}`}
                  onClick={() => update("appearance", option.value)}
                >
                  <span className="as-theme-check"><Check size={14} /></span>
                  <ThemePreview kind={option.kind} />
                  <span className="as-theme-title"><Icon size={16} /> {option.value}</span>
                  <small>{option.description}</small>
                  {selected && <span className="as-active-label">SELECTED THEME</span>}
                </button>
              );
            })}
          </div>
          <p className="as-hint">Your selection is a draft until you save your preferences.</p>
        </section>

        <section className="as-card">
          <div className="as-card-heading">
            <span className="as-icon as-icon-indigo"><Bell size={20} /></span>
            <div>
              <h2>Notifications</h2>
              <p>Choose which messages you receive.</p>
            </div>
          </div>

          {notificationGroups.map(group => (
            <div className="as-setting-group" key={group.label}>
              <h3 className="as-group-label">{group.label}</h3>
              {group.options.map(([key, title, description]) => (
                <SettingSwitch
                  key={key}
                  settingKey={key}
                  title={title}
                  description={description}
                  value={Boolean(settings[key])}
                  onChange={update}
                />
              ))}
            </div>
          ))}
        </section>

        <section className="as-card">
          <div className="as-card-heading">
            <span className="as-icon as-icon-green"><ShieldCheck size={20} /></span>
            <div>
              <h2>Privacy</h2>
              <p>Control how personal information appears in your workspace.</p>
            </div>
          </div>

          {privacyOptions.map(([key, title, description]) => (
            <SettingSwitch
              key={key}
              settingKey={key}
              title={title}
              description={description}
              value={Boolean(settings[key])}
              onChange={update}
            />
          ))}
        </section>

        <div className="as-footnote">
          <Info size={18} />
          <p>
            These are personal workspace preferences stored in this browser.
            They do not change your account permissions, backend security
            controls or actual email delivery settings.
          </p>
        </div>
      </div>

      <div className={`as-savebar ${dirty ? "visible" : ""}`} role="region" aria-label="Save changes" aria-hidden={!dirty}>
        <div className="as-save-status">
          <i />
          <span>You have unsaved changes</span>
        </div>
        <div className="as-actions">
          <button type="button" className="as-button secondary" onClick={reset}>
            <RotateCcw size={16} /> Reset defaults
          </button>
          <button type="button" className="as-button primary" onClick={save} disabled={!dirty}>
            <Save size={16} /> Save preferences
          </button>
        </div>
      </div>

      {toast && (
        <div className="as-toast" role="status" aria-live="polite">
          <CheckCircle2 size={17} /> {toast}
        </div>
      )}
    </main>
  );
}
