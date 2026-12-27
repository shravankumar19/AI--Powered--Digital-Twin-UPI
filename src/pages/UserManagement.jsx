
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  ShieldCheck,
  X,
  Mail,
  UserRound,
  UserCog,
  CircleCheck,
  Eye,
  Filter,
  Power,
  BriefcaseBusiness,
  RefreshCw,
  AlertTriangle,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import "./UserManagement.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

const ROLE_LABELS = {
  admin: "Admin",
  fraud_analyst: "Analyst",
  simulation_user: "Simulation User",
  user: "Simulation User",
};

function formatUser(user) {
  const role = String(user.role || "user").toLowerCase();
  const status = String(user.status || "ACTIVE").toUpperCase();

  return {
    id: user.id,
    name: user.full_name || "Unnamed User",
    email: user.email || "",
    role,
    status,
    createdAt: user.created_at || null,
  };
}

export default function UserManagement({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedUser, setSelectedUser] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const currentUserId = Number(currentUser?.id);

  const fetchUsers = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/admin/users`, {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Your session has expired. Please log in again.");
        }

        if (response.status === 403) {
          throw new Error("Administrator access is required.");
        }

        throw new Error(`Unable to load users (${response.status}).`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid user data received from the backend.");
      }

      const formattedUsers = data.map(formatUser);

      setUsers(formattedUsers);

      setSelectedUser((previous) => {
        if (!previous) return null;

        return (
          formattedUsers.find((user) => user.id === previous.id) || null
        );
      });
    } catch (err) {
      setError(err.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();

    const interval = setInterval(fetchUsers, 15000);

    return () => clearInterval(interval);
  }, [fetchUsers]);

  const activeCount = users.filter(
    (user) => user.status === "ACTIVE"
  ).length;

  const inactiveCount = users.length - activeCount;

  const analystCount = users.filter(
    (user) => user.role === "fraud_analyst"
  ).length;

  const adminCount = users.filter(
    (user) => user.role === "admin"
  ).length;

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const text = search.trim().toLowerCase();

      const matchesSearch =
        !text ||
        `${user.name} ${user.email} ${user.role}`
          .toLowerCase()
          .includes(text);

      const matchesRole =
        roleFilter === "All" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "All" || user.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  async function updateRole(user, newRole) {
    if (user.role === newRole) return;

    if (user.id === currentUserId) {
      setError("You cannot change your own administrator role.");
      return;
    }

    const confirmed = window.confirm(
      `Change ${user.name}'s role to ${ROLE_LABELS[newRole]}?`
    );

    if (!confirmed) return;

    setUpdatingId(user.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/admin/users/${user.id}/role`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            role: newRole,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || `Role update failed (${response.status}).`
        );
      }

      await fetchUsers();
      setSuccess(`Updated ${user.name}'s role successfully.`);
    } catch (err) {
      setError(err.message || "Unable to update user role.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function toggleStatus(user) {
    if (user.id === currentUserId && user.status === "ACTIVE") {
      setError("You cannot disable your own administrator account.");
      return;
    }

    const newStatus =
      user.status === "ACTIVE" ? "DISABLED" : "ACTIVE";

    const action = newStatus === "ACTIVE" ? "enable" : "disable";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.name}'s account?`
    );

    if (!confirmed) return;

    setUpdatingId(user.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/admin/users/${user.id}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || `Account update failed (${response.status}).`
        );
      }

      await fetchUsers();
      setSuccess(`${user.name}'s account was ${action}d successfully.`);
    } catch (err) {
      setError(err.message || "Unable to update account status.");
    } finally {
      setUpdatingId(null);
    }
  }


  async function deleteUser(user) {
    if (user.id === currentUserId) {
      setError("You cannot delete your own administrator account.");
      return;
    }

    if (["admin", "fraud_analyst"].includes(user.role)) {
      setError("Administrator and Fraud Analyst accounts are protected and cannot be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `DELETE USER ACCOUNT?\n\nName: ${user.name}\nEmail: ${user.email}\n\nUsers with transaction history will be anonymized to preserve financial records. Users without transactions will be permanently deleted.\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setUpdatingId(user.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/admin/users/${user.id}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || `User deletion failed (${response.status}).`
        );
      }

      setSelectedUser((previous) =>
        previous?.id === user.id ? null : previous
      );

      await fetchUsers();

      setSuccess(
        data.deletion_type === "ANONYMIZED"
          ? `${user.name}'s account was anonymized. Transaction history was preserved.`
          : `${user.name}'s account was permanently deleted.`
      );
    } catch (err) {
      setError(err.message || "Unable to delete user account.");
    } finally {
      setUpdatingId(null);
    }
  }

  function resetFilters() {
    setSearch("");
    setRoleFilter("All");
    setStatusFilter("All");
  }

  function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? String(value)
      : date.toLocaleString("en-IN");
  }

  return (
    <div className="user-page">
      <div className="user-header">
        <div>
          <span className="user-tag">ADMINISTRATION</span>
          <h1>User & Access Management</h1>
          <p>
            Manage registered platform users, roles and account status.
          </p>
        </div>

        <button
          type="button"
          className="user-add-button"
          onClick={() => {
            setError("");
            setSuccess("");
            fetchUsers();
          }}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh Users
        </button>
      </div>

      {error && (
        <div className="user-error">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div className="user-success">
          <CircleCheck size={17} />
          {success}
        </div>
      )}

      <div className="user-stats">
        <div className="user-stat-card">
          <div className="user-stat-icon blue">
            <Users size={21} />
          </div>
          <div>
            <span>Total Users</span>
            <h2>{loading ? "..." : users.length}</h2>
          </div>
        </div>

        <div className="user-stat-card">
          <div className="user-stat-icon green">
            <ShieldCheck size={21} />
          </div>
          <div>
            <span>Active Users</span>
            <h2>{loading ? "..." : activeCount}</h2>
          </div>
        </div>

        <div className="user-stat-card">
          <div className="user-stat-icon purple">
            <UserCog size={21} />
          </div>
          <div>
            <span>Fraud Analysts</span>
            <h2>{loading ? "..." : analystCount}</h2>
          </div>
        </div>

        <div className="user-stat-card">
          <div className="user-stat-icon orange">
            <BriefcaseBusiness size={21} />
          </div>
          <div>
            <span>Administrators</span>
            <h2>{loading ? "..." : adminCount}</h2>
          </div>
        </div>
      </div>

      <div className="user-panel">
        <div className="user-panel-heading">
          <div>
            <h2>User Directory</h2>
            <p>
              Showing {filteredUsers.length} of {users.length} registered users
              {inactiveCount > 0 ? ` · ${inactiveCount} disabled` : ""}
            </p>
          </div>

          <div className="user-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users..."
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

        <div className="user-filters">
          <div className="user-filter-label">
            <Filter size={16} />
            Filters
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="All">All Roles</option>
            <option value="admin">Admin</option>
            <option value="fraud_analyst">Analyst</option>
            <option value="simulation_user">Simulation User</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Inactive</option>
          </select>

          <button
            type="button"
            className="user-reset-button"
            onClick={resetFilters}
          >
            Reset Filters
          </button>
        </div>

        <div className="user-table">
          <div className="user-row user-table-heading">
            <span>User</span>
            <span>Email Address</span>
            <span>Role</span>
            <span>Status</span>
            <span>Actions</span>
          </div>

          {loading && users.length === 0 ? (
            <div className="user-empty">
              <LoaderCircle size={30} />
              <h3>Loading registered users...</h3>
              <p>Connecting to the DT-UPI database.</p>
            </div>
          ) : filteredUsers.length > 0 ? (
            filteredUsers.map((user) => {
              const isUpdating = updatingId === user.id;
              const isSelf = user.id === currentUserId;

              return (
                <div className="user-row" key={user.id}>
                  <span className="user-name">
                    <span className="user-avatar">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                    <strong>{user.name}</strong>
                  </span>

                  <span className="user-email">
                    <Mail size={14} />
                    {user.email}
                  </span>

                  <span
                    className={`user-role ${
                      user.role === "fraud_analyst"
                        ? "analyst"
                        : user.role
                    }`}
                  >
                    {ROLE_LABELS[user.role] || user.role}
                  </span>

                  <span
                    className={`user-status ${
                      user.status === "ACTIVE" ? "active" : "inactive"
                    }`}
                  >
                    <span />
                    {user.status === "ACTIVE" ? "Active" : "Inactive"}
                  </span>

                  <span className="user-actions">
                    <button
                      type="button"
                      className="user-view-button"
                      onClick={() => setSelectedUser(user)}
                      title="View user details"
                      aria-label="View user details"
                    >
                      <Eye size={16} />
                    </button>

                    <select
                      aria-label={`Change role for ${user.name}`}
                      value={user.role}
                      disabled={isUpdating || isSelf}
                      onChange={(e) => updateRole(user, e.target.value)}
                      title={
                        isSelf
                          ? "You cannot change your own role"
                          : "Change user role"
                      }
                    >
                      <option value="simulation_user">Simulation User</option>
                      <option value="fraud_analyst">Analyst</option>
                      <option value="admin">Admin</option>
                    </select>

                    <button
                      type="button"
                      className="user-toggle-button"
                      onClick={() => toggleStatus(user)}
                      disabled={isUpdating || (isSelf && user.status === "ACTIVE")}
                      title={
                        isSelf
                          ? "You cannot disable your own account"
                          : "Change account status"
                      }
                    >
                      {isUpdating ? (
                        <LoaderCircle size={15} />
                      ) : (
                        <Power size={15} />
                      )}
                      {user.status === "ACTIVE" ? "Disable" : "Enable"}
                    </button>

                    <button
                      type="button"
                      className="user-delete"
                      onClick={() => deleteUser(user)}
                      disabled={
                        isUpdating ||
                        isSelf ||
                        ["admin", "fraud_analyst"].includes(user.role)
                      }
                      title={
                        isSelf
                          ? "You cannot delete your own account"
                          : ["admin", "fraud_analyst"].includes(user.role)
                            ? "Privileged accounts are protected from deletion"
                            : "Delete user account"
                      }
                      aria-label={`Delete ${user.name}`}
                    >
                      {isUpdating ? (
                        <LoaderCircle size={15} />
                      ) : (
                        <Trash2 size={15} />
                      )}
                      Delete
                    </button>
                  </span>
                </div>
              );
            })
          ) : (
            <div className="user-empty">
              <Users size={34} />
              <h3>No users found</h3>
              <p>Try changing your search or filter settings.</p>
              <button type="button" onClick={resetFilters}>
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {selectedUser && (
        <div
          className="user-modal-overlay"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="user-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="user-modal-heading">
              <h2>User Details</h2>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close details"
              >
                <X size={19} />
              </button>
            </div>

            <div className="user-modal-avatar">
              {selectedUser.name.charAt(0).toUpperCase()}
            </div>

            <h3>{selectedUser.name}</h3>
            <p className="user-modal-email">{selectedUser.email}</p>

            <div className="user-detail-row">
              <span>Role</span>
              <strong>
                {ROLE_LABELS[selectedUser.role] || selectedUser.role}
              </strong>
            </div>

            <div className="user-detail-row">
              <span>Account Status</span>
              <strong
                className={`user-status ${
                  selectedUser.status === "ACTIVE" ? "active" : "inactive"
                }`}
              >
                <span />
                {selectedUser.status === "ACTIVE" ? "Active" : "Inactive"}
              </strong>
            </div>

            <div className="user-detail-row">
              <span>Account ID</span>
              <strong>{selectedUser.id}</strong>
            </div>

            <div className="user-detail-row">
              <span>Registered</span>
              <strong>{formatDate(selectedUser.createdAt)}</strong>
            </div>

            <button
              type="button"
              className="user-modal-done"
              onClick={() => setSelectedUser(null)}
            >
              <CircleCheck size={16} />
              Done
            </button>
          </div>
        </div>
      )}

      <div className="user-note">
        <ShieldCheck size={18} />
        <p>
          <strong>Live Database:</strong> User records and access changes
          are retrieved from and saved to the DT-UPI backend database.
          New users can register through the signup page.
        </p>
      </div>
    </div>
  );
}
