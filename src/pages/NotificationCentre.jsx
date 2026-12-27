
import { useMemo, useState } from "react";
import {
  Bell,
  ShieldAlert,
  BrainCircuit,
  Settings,
  Search,
  CheckCheck,
  Trash2,
  Check,
  Inbox,
  X,
  Clock3,
  Info,
  ArrowUpRight,
} from "lucide-react";

import { useNotifications } from "../NotificationContext.jsx";
import "./NotificationCentre.css";

export default function NotificationCentre() {
  const {
    notifications = [],
    unreadCount = 0,
    markAsRead,
    markAllRead,
    deleteNotification,
    clearAll,
  } = useNotifications();

  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedNotification, setSelectedNotification] = useState(null);

  const readCount = notifications.length - unreadCount;

  function getTransactionId(item) {
    if (item.transaction_id) return item.transaction_id;

    const match = (item.message || "").match(/UPI-[A-Za-z0-9-]+/i);
    return match?.[0] || "Not available";
  }

  function getRiskScore(item) {
    const match = (item.message || "").match(
      /risk\s*score\s*:\s*(\d+(?:\.\d+)?)\s*%?/i
    );

    return match ? `${match[1]}%` : "Not available";
  }

  function getDecision(item) {
    const message = (item.message || "").toUpperCase();

    if (message.includes("BLOCK")) return "BLOCK";
    if (message.includes("REVIEW")) return "REVIEW";
    if (message.includes("APPROVE")) return "APPROVE";

    return "Not specified";
  }

  function getSeverity(item) {
    const score = Number(
      getRiskScore(item).replace("%", "")
    );

    if (Number.isFinite(score) && score >= 90) return "Critical";
    if (Number.isFinite(score) && score >= 70) return "High";
    if (Number.isFinite(score) && score >= 40) return "Medium";

    const title = (item.title || "").toLowerCase();

    if (title.includes("critical")) return "Critical";
    if (title.includes("high-risk")) return "Critical";
    if (title.includes("review")) return "High";

    return "Normal";
  }

  function getSeverityClass(severity) {
    return severity.toLowerCase();
  }

  function getIcon(category) {
    const value = (category || "").toLowerCase();

    if (value.includes("fraud") || value.includes("alert")) {
      return <ShieldAlert size={21} />;
    }

    if (value.includes("ai")) {
      return <BrainCircuit size={21} />;
    }

    return <Settings size={21} />;
  }

  function getIconClass(category) {
    const value = (category || "").toLowerCase();

    if (value.includes("fraud") || value.includes("alert")) {
      return "fraud-icon";
    }

    if (value.includes("ai")) {
      return "ai-icon";
    }

    return "system-icon";
  }

  function getTime(item) {
    if (item.time) return item.time;

    if (!item.createdAt) return "Time unavailable";

    const date = new Date(item.createdAt);

    if (Number.isNaN(date.getTime())) return "Time unavailable";

    const difference = Math.max(0, Date.now() - date.getTime());
    const minutes = Math.floor(difference / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;

    return `${Math.floor(hours / 24)} days ago`;
  }

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      const matchesFilter =
        filter === "All" ||
        (filter === "Unread" && !item.read) ||
        (filter === "Read" && item.read);

      const transactionId = item.transaction_id || "";
      const searchableText =
        `${item.title || ""} ${item.message || ""} ${item.category || ""} ${transactionId}`.toLowerCase();

      return matchesFilter && searchableText.includes(search.toLowerCase());
    });
  }, [notifications, filter, search]);

  function openDetails(item) {
    if (!item.read) {
      markAsRead(item.id);
    }

    setSelectedNotification(item);
  }

  function closeDetails() {
    setSelectedNotification(null);
  }

  function openTransaction(item) {
    const transactionId = getTransactionId(item);

    if (!transactionId || transactionId === "Not available") return;

    sessionStorage.setItem("dtupi_selected_transaction", String(transactionId));
    closeDetails();

    window.dispatchEvent(
      new CustomEvent("dtupi:navigate", { detail: "Transactions" })
    );
  }

  function handleDelete(event, id) {
    event.stopPropagation();

    if (window.confirm("Are you sure you want to delete this notification?")) {
      deleteNotification(id);

      if (selectedNotification?.id === id) {
        closeDetails();
      }
    }
  }

  function handleClearAll() {
    if (window.confirm("Delete all notifications?")) {
      clearAll();
      closeDetails();
    }
  }

  return (
    <div className="notification-page">

      {/* PAGE HEADER */}
      <div className="notification-header">
        <div>
          <span className="notification-tag">
            DT-UPI NOTIFICATIONS
          </span>

          <h1>Notification Centre</h1>

          <p>
            Monitor fraud alerts, AI events and platform activity.
          </p>
        </div>

        <div className="notification-bell">
          <Bell size={25} />
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="notification-summary">

        <div className="notification-stat">
          <div className="notification-stat-icon blue">
            <Bell />
          </div>

          <div>
            <span>Total Notifications</span>
            <h2>{notifications.length}</h2>
          </div>
        </div>

        <div className="notification-stat">
          <div className="notification-stat-icon orange">
            <Inbox />
          </div>

          <div>
            <span>Unread Alerts</span>
            <h2>{unreadCount}</h2>
          </div>
        </div>

        <div className="notification-stat">
          <div className="notification-stat-icon green">
            <CheckCheck />
          </div>

          <div>
            <span>Read Notifications</span>
            <h2>{readCount}</h2>
          </div>
        </div>

      </div>

      {/* NOTIFICATION FEED */}
      <section className="notification-panel">

        <div className="notification-panel-header">
          <div>
            <h2>Notification Feed</h2>
            <p>
              Received messages and system-generated alerts.
            </p>
          </div>

          <div className="notification-header-actions">

            <button
              className="mark-all-button"
              onClick={markAllRead}
              disabled={unreadCount === 0}
            >
              <CheckCheck size={15} />
              Mark all read
            </button>

            <button
              className="clear-all-button"
              onClick={handleClearAll}
              disabled={notifications.length === 0}
            >
              <Trash2 size={15} />
              Clear all
            </button>

          </div>
        </div>

        {/* SEARCH */}
        <div className="notification-toolbar">

          <div className="notification-search">
            <Search size={17} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, message or transaction ID..."
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

        </div>

        {/* FILTER BUTTONS - NO NUMBER BADGES */}
        <div className="notification-filters">

          {["All", "Unread", "Read"].map((item) => (
            <button
              key={item}
              type="button"
              className={filter === item ? "selected" : ""}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}

        </div>

        {/* RESULTS */}
        <div className="notification-results-heading">
          <strong>Received notifications</strong>
          <span>{filteredNotifications.length} results</span>
        </div>

        {filteredNotifications.length === 0 ? (

          <div className="notification-empty">
            <Inbox size={38} />

            <h3>No notifications found</h3>

            <p>
              There are no notifications matching your search or filter.
            </p>

            <button
              onClick={() => {
                setSearch("");
                setFilter("All");
              }}
            >
              Clear filters
            </button>
          </div>

        ) : (

          filteredNotifications.map((item) => {
            const severity = getSeverity(item);
            const transactionId = getTransactionId(item);

            return (
              <div
                className={`notification-item ${!item.read ? "unread" : ""}`}
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => openDetails(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openDetails(item);
                  }
                }}
                title="Open notification details"
              >

                <div
                  className={`notification-icon ${getIconClass(item.category)}`}
                >
                  {getIcon(item.category)}
                </div>

                <div className="notification-content">

                  <div className="notification-title-row">

                    {!item.read && (
                      <span className="unread-dot" />
                    )}

                    <h3>{item.title || "Notification"}</h3>

                    <span
                      className={`notification-severity ${getSeverityClass(severity)}`}
                    >
                      {severity}
                    </span>

                  </div>

                  <p>{item.message || "No message available."}</p>

                  <div className="notification-meta">

                    <span className="notification-category">
                      {item.category || "System"}
                    </span>

                    <span>
                      <Clock3 size={13} />
                      {getTime(item)}
                    </span>

                    <span>{item.read ? "Read" : "Unread"}</span>

                    {transactionId !== "Not available" && (
                      <span>{transactionId}</span>
                    )}

                  </div>

                </div>

                <div className="notification-actions">

                  {!item.read && (
                    <button
                      type="button"
                      title="Mark as read"
                      aria-label="Mark as read"
                      onClick={(event) => {
                        event.stopPropagation();
                        markAsRead(item.id);
                      }}
                    >
                      <Check size={16} />
                    </button>
                  )}

                  <button
                    type="button"
                    title="Delete notification"
                    aria-label="Delete notification"
                    onClick={(event) => handleDelete(event, item.id)}
                  >
                    <Trash2 size={16} />
                  </button>

                  <button
                    type="button"
                    title="View details"
                    aria-label="View details"
                    onClick={(event) => {
                      event.stopPropagation();
                      openDetails(item);
                    }}
                  >
                    <ArrowUpRight size={16} />
                  </button>

                </div>

              </div>
            );
          })

        )}

      </section>

      {/* ADVANCED NOTIFICATION DETAILS */}
      {selectedNotification && (() => {
        const item = selectedNotification;
        const severity = getSeverity(item);
        const transactionId = getTransactionId(item);
        const decision = getDecision(item);
        const riskScore = getRiskScore(item);

        return (
          <div
            className="notification-detail-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeDetails();
              }
            }}
          >

            <div
              className="notification-detail-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-detail-heading"
            >

              <div className="notification-detail-header">

                <div>
                  <span className="notification-tag">
                    ALERT DETAILS
                  </span>

                  <h2 id="notification-detail-heading">
                    Notification Information
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={closeDetails}
                  aria-label="Close details"
                >
                  <X size={20} />
                </button>

              </div>

              {/* ALERT TITLE */}
              <div className="notification-detail-title">

                <div className={`notification-icon ${getIconClass(item.category)}`}>
                  {getIcon(item.category)}
                </div>

                <div>
                  <h3>{item.title || "Notification"}</h3>

                  <span
                    className={`notification-severity ${getSeverityClass(severity)}`}
                  >
                    {severity}
                  </span>
                </div>

              </div>

              {/* FULL MESSAGE */}
              <div className="notification-detail-message">
                {item.message || "No additional message is available."}
              </div>

              {/* DETAILED INFORMATION */}
              <div className="notification-detail-grid">

                <div>
                  <span>Category</span>
                  <strong>{item.category || "System"}</strong>
                </div>

                <div>
                  <span>Notification Status</span>
                  <strong>{item.read ? "Read" : "Unread"}</strong>
                </div>

                <div>
                  <span>Time Received</span>
                  <strong>{getTime(item)}</strong>
                </div>

                <div>
                  <span>Transaction ID</span>
                  <strong>{transactionId}</strong>
                </div>

                <div>
                  <span>Risk Score</span>
                  <strong>{riskScore}</strong>
                </div>

                <div>
                  <span>Transaction Decision</span>
                  <strong>{decision}</strong>
                </div>

                <div>
                  <span>Severity Level</span>
                  <strong>{severity}</strong>
                </div>

                <div>
                  <span>Notification ID</span>
                  <strong>{String(item.id)}</strong>
                </div>

                {item.createdAt && (
                  <div>
                    <span>Received Date</span>
                    <strong>
                      {new Date(item.createdAt).toLocaleString()}
                    </strong>
                  </div>
                )}

              </div>

              <div className="notification-detail-footer">
                <Info size={16} />

                <span>
                  Details are displayed from the notification data
                  currently available. Missing information is not
                  artificially generated.
                </span>
              </div>

              <div className="notification-detail-actions">
                {transactionId !== "Not available" && (
                  <button
                    type="button"
                    className="notification-view-transaction"
                    onClick={() => openTransaction(item)}
                  >
                    <ArrowUpRight size={17} />
                    View Transaction
                  </button>
                )}

                <button
                  type="button"
                  className="notification-detail-close"
                  onClick={closeDetails}
                >
                  Close details
                </button>
              </div>

            </div>

          </div>
        );
      })()}

    </div>
  );
}
