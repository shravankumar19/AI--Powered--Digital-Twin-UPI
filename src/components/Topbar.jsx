import { useState } from "react";

import {
  ChevronDown,
  LogOut,
  Play,
} from "lucide-react";

import "./Topbar.css";

export default function Topbar({
  currentUser,
  availablePages = [],
  onNavigate,
  onLogout,
  loggingOut = false,
}) {
  const [profileOpen, setProfileOpen] = useState(false);

  const normalizedRole = String(currentUser?.role || "user").trim().toLowerCase();

  const role = String(currentUser?.role || "user")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const fullName = normalizedRole === "admin" ? "Admin" : (currentUser?.full_name || "DT-UPI User");

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  function handleRunSimulation() {
    if (availablePages.includes("Simulator")) {
      onNavigate?.("Simulator");
      setProfileOpen(false);
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-identity">
        <div className="topbar-brand">
          <strong className="topbar-wordmark">DT UPI</strong>
        </div>

        <div className="topbar-project">
          <h2>AI-Powered Digital Twin for UPI</h2>
          <p>Intelligence Behind Every UPI Transaction.</p>
        </div>
      </div>

      <div className="topbar-controls">
        {normalizedRole !== "admin" && availablePages.includes("Simulator") && (
          <button
            type="button"
            className="run-simulation-button"
            onClick={handleRunSimulation}
          >
            <Play size={15} fill="currentColor" />
            <span>Run Simulation</span>
          </button>
        )}

        {/* Profile Menu */}
        <div className="topbar-popup-container">
          <button
            type="button"
            className="topbar-profile-button"
            onClick={() => setProfileOpen((previous) => !previous)}
          >
            <span className="topbar-avatar">{initials || "U"}</span>

            <span className="topbar-profile-details">
              <strong>{fullName}</strong>
              <small>{role}</small>
            </span>

            <ChevronDown size={16} />
          </button>

          {profileOpen && (
            <div className="topbar-profile-menu">
              <div className="profile-menu-info">
                <strong>{fullName}</strong>
                <span>{currentUser?.email}</span>
                <small>{role}</small>
              </div>

              <button
                type="button"
                className="profile-logout-button"
                onClick={onLogout}
                disabled={loggingOut}
              >
                <LogOut size={16} />
                {loggingOut ? "Signing out..." : "Logout"}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
