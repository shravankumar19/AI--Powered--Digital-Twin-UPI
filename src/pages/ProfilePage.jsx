import { API_BASE as API } from "../config/api.js";
import { useEffect, useState } from "react";
import {
  UserRound, Mail, ShieldCheck, CalendarDays, Pencil,
  Check, X, Sparkles, LockKeyhole, BadgeCheck,
  ArrowUpRight, RefreshCw
} from "lucide-react";
import "./ProfilePage.css";



const roleNames = {
  simulation_user: "Simulation User",
  fraud_analyst: "Fraud Intelligence Analyst",
  admin: "System Administrator",
};

function initials(name = "") {
  return name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase() || "").join("") || "U";
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric", month: "long", year: "numeric"
      });
}

export default function ProfilePage({ onUserUpdated }) {
  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadProfile() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/auth/me`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Unable to load your profile. Please sign in again.");
      const data = await response.json();
      setUser(data);
      setName(data.full_name || "");
    } catch (err) {
      setError(err.message || "Could not connect to DT-UPI.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadProfile(); }, []);

  async function saveProfile(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 60) {
      setError("Your name must contain between 2 and 60 characters.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API}/auth/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ full_name: cleanName }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Profile update failed.");
      }

      setUser(data.profile || data.user);
      setName(data.user?.full_name || cleanName);
      onUserUpdated?.(data.user);
      setEditing(false);
      setMessage("Your profile has been updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="profile-loading"><RefreshCw className="profile-spin" /> Loading your profile...</div>;
  }

  if (!user) {
    return <div className="profile-page"><div className="profile-error">{error || "Profile unavailable."}<button onClick={loadProfile}>Retry</button></div></div>;
  }

  const role = roleNames[user.role] || "DT-UPI Member";

  return (
    <main className="profile-page">
      <div className="profile-shell">
        <header className="profile-heading profile-enter">
          <div>
            <div className="profile-eyebrow"><Sparkles size={14} /> YOUR PERSONAL SPACE</div>
            <h1>My Profile<span>.</span></h1>
            <p>Your identity, account details and personal workspace.</p>
          </div>
          <button className="profile-top-edit" onClick={() => { setName(user.full_name); setEditing(true); setMessage(""); setError(""); }} disabled={editing}>
            <Pencil size={16} /> Edit Profile
          </button>
        </header>

        <section className="profile-hero profile-enter">
          <div className="profile-hero-glow" />
          <div className="profile-avatar-wrap">
            <div className="profile-avatar">{initials(user.full_name)}</div>
            <span className="profile-online-dot" />
          </div>
          <div className="profile-hero-info">
            <div className="profile-member-label">DT-UPI ACCOUNT</div>
            <h2>{user.full_name}</h2>
            <p><Mail size={15} /> {user.email}</p>
            <div className="profile-pills">
              <span><BadgeCheck size={14} /> {role}</span>
              <span className="profile-active-pill"><i /> {String(user.status || "ACTIVE").replaceAll("_", " ")}</span>
            </div>
            <div className="profile-hero-meta">
              <span><Mail size={15} /> {user.email}</span>
              <span><ShieldCheck size={15} /> DTU-{String(user.id).padStart(5, "0")}</span>
              <span><CalendarDays size={15} /> Member since: {formatDate(user.created_at)}</span>
            </div>
          </div>
        </section>

        {message && <div className="profile-success"><Check size={17} /> {message}</div>}
        {error && <div className="profile-error">{error}</div>}

        <div className="profile-content-grid">
          <section className="profile-card profile-enter delay-one">
            <div className="profile-card-heading">
              <div className="profile-card-icon"><UserRound size={19} /></div>
              <div><h3>Personal information</h3><p>Manage your identity details</p></div>
              {!editing && <span className="profile-card-caption">ACCOUNT DETAILS</span>}
            </div>

            {editing ? (
              <form onSubmit={saveProfile} className="profile-edit-form">
                <label htmlFor="profile-name">Full name</label>
                <input id="profile-name" value={name} onChange={e => setName(e.target.value)} maxLength={60} autoFocus />
                <div className="profile-form-actions">
                  <button type="button" className="profile-cancel-btn" onClick={() => { setEditing(false); setName(user.full_name); setError(""); }}><X size={15} /> Cancel</button>
                  <button type="submit" className="profile-save-btn" disabled={saving}><Check size={15} /> {saving ? "Saving..." : "Save changes"}</button>
                </div>
              </form>
            ) : (
              <div className="profile-detail-list">
                <div className="profile-detail"><span>Full name</span><strong>{user.full_name}</strong></div>
                <div className="profile-detail"><span>Email address</span><strong>{user.email}</strong></div>
                <div className="profile-detail"><span>Account ID</span><strong className="profile-mono">DTU-{String(user.id).padStart(5, "0")}</strong></div>
                <div className="profile-detail"><span>Member since</span><strong>{formatDate(user.created_at)}</strong></div>
              </div>
            )}
          </section>

          <section className="profile-card profile-enter delay-two">
            <div className="profile-card-heading">
              <div className="profile-card-icon"><ShieldCheck size={19} /></div>
              <div><h3>Account status</h3><p>Your access and permissions</p></div>
            </div>
            <div className={`profile-status-panel ${String(user.status || "ACTIVE").toUpperCase() !== "ACTIVE" ? "profile-status-inactive" : ""}`}>
              <div className="profile-status-check">{String(user.status || "ACTIVE").toUpperCase() === "ACTIVE" ? <Check size={20} /> : <ShieldCheck size={20} />}</div>
              <div><strong>Account {String(user.status || "ACTIVE").toLowerCase().replaceAll("_", " ")}</strong><p>{String(user.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "Your account is enabled and available." : "Your account status is managed by the DT-UPI platform."}</p></div>
            </div>
            <div className="profile-detail"><span>Workspace role</span><strong>{role}</strong></div>
            <div className="profile-detail"><span>Access type</span><strong>Authenticated session</strong></div>
            <div className="profile-security-note"><LockKeyhole size={16} /><span>Your role and permissions are managed securely by the platform.</span></div>
          </section>
        </div>

        <section className="profile-bottom-banner profile-enter delay-three">
          <div className="profile-bottom-icon"><ShieldCheck size={24} /></div>
          <div>
            <strong>Analyst workspace protected.</strong>
            <p>Your role-based access and investigation permissions are managed securely by DT-UPI.</p>
          </div>
          <div className="profile-bottom-tag">SECURE WORKSPACE <ArrowUpRight size={14} /></div>
        </section>
        <footer className="profile-footer">DT-UPI · Financial Intelligence Platform · Profile</footer>
      </div>
    </main>
  );
}
