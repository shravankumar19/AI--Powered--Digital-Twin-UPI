import { API_BASE as API_URL } from "./config/api.js";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const NotificationContext = createContext(null);



function formatTime(value) {
  if (!value) return "Just now";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;

  return `${Math.floor(seconds / 86400)} days ago`;
}

function normalizeNotification(item) {
  const createdAt = item.created_at || item.createdAt || item.time;

  return {
    id: item.id,
    transaction_id: item.transaction_id ?? null,
    title: item.title || "New Notification",
    message: item.message || "",
    category: item.category || "System",
    createdAt,
    time: formatTime(createdAt),
    read: Boolean(item.read),
  };
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  let data = {};

  try {
    data = await response.json();
  } catch {
    // Some successful responses may not contain JSON.
  }

  if (!response.ok) {
    const error = new Error(
      data.detail || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);

  const mountedRef = useRef(true);
  const requestRef = useRef(false);

  const refreshNotifications = useCallback(async () => {
    if (requestRef.current) return;

    requestRef.current = true;

    try {
      const data = await apiRequest("/notifications");

      if (!mountedRef.current) return;

      setNotifications(
        Array.isArray(data.notifications)
          ? data.notifications.map(normalizeNotification)
          : []
      );

      setConnected(true);
      setLoading(false);
    } catch (error) {
      if (!mountedRef.current) return;

      if (error.status === 401 || error.status === 403) {
        setNotifications([]);
        setConnected(false);
      } else {
        console.error("Could not load backend notifications:", error);
        setConnected(false);
      }

      setLoading(false);
    } finally {
      requestRef.current = false;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    refreshNotifications();

    // Refresh after login, including session changes.
    const handleLogin = () => {
      refreshNotifications();
    };

    window.addEventListener("dtupi:login", handleLogin);

    // Also detects restored sessions and logout.
    const interval = window.setInterval(() => {
      refreshNotifications();
    }, 15000);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("dtupi:login", handleLogin);
      window.clearInterval(interval);
    };
  }, [refreshNotifications]);

  const addNotification = useCallback(
    async (notification) => {
      if (!notification || typeof notification !== "object") return null;

      try {
        const data = await apiRequest("/notifications", {
          method: "POST",
          body: JSON.stringify({
            title: notification.title || "New Notification",
            message: notification.message || "",
            category: notification.category || "System",
            transaction_id: notification.transaction_id ?? null,
          }),
        });

        await refreshNotifications();

        return data.notification_id ?? null;
      } catch (error) {
        console.error("Could not create notification:", error);
        return null;
      }
    },
    [refreshNotifications]
  );

  const markAsRead = useCallback(
    async (id) => {
      try {
        await apiRequest(`/notifications/${id}/read`, {
          method: "PATCH",
        });

        setNotifications((previous) =>
          previous.map((item) =>
            item.id === id ? { ...item, read: true } : item
          )
        );

        await refreshNotifications();
      } catch (error) {
        console.error("Could not mark notification as read:", error);
      }
    },
    [refreshNotifications]
  );

  const markAllRead = useCallback(async () => {
    try {
      await apiRequest("/notifications/read-all", {
        method: "PATCH",
      });

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, read: true }))
      );

      await refreshNotifications();
    } catch (error) {
      console.error("Could not mark all notifications as read:", error);
    }
  }, [refreshNotifications]);

  const deleteNotification = useCallback(
    async (id) => {
      try {
        await apiRequest(`/notifications/${id}`, {
          method: "DELETE",
        });

        setNotifications((previous) =>
          previous.filter((item) => item.id !== id)
        );
      } catch (error) {
        console.error("Could not delete notification:", error);
      }
    },
    []
  );

  const clearAll = useCallback(async () => {
    const ids = notifications.map((item) => item.id);

    await Promise.all(ids.map((id) => deleteNotification(id)));
  }, [notifications, deleteNotification]);

  const clearRead = useCallback(async () => {
    const ids = notifications
      .filter((item) => item.read)
      .map((item) => item.id);

    await Promise.all(ids.map((id) => deleteNotification(id)));
  }, [notifications, deleteNotification]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const readCount = notifications.length - unreadCount;

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      readCount,
      totalCount: notifications.length,
      loading,
      connected,
      refreshNotifications,
      addNotification,
      markAsRead,
      markAllRead,
      deleteNotification,
      clearAll,
      clearRead,
    }),
    [
      notifications,
      unreadCount,
      readCount,
      loading,
      connected,
      refreshNotifications,
      addNotification,
      markAsRead,
      markAllRead,
      deleteNotification,
      clearAll,
      clearRead,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications must be used inside NotificationProvider."
    );
  }

  return context;
}
