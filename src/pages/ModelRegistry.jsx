import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrainCircuit, Plus, Search, Box, Code2, FlaskConical, Rocket,
  X, Trash2, Eye, GitBranch, CalendarDays, AlertCircle,
  CheckCircle2, RefreshCw, Database, ShieldCheck, FileCheck2,
  Layers3, Clock
} from "lucide-react";
import "./ModelRegistry.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const statusOptions = ["Development", "Testing", "Production", "Archived"];
const typeOptions = [
  "Classification", "Anomaly Detection", "Adaptive Learning",
  "Neural Network", "Regression", "Graph Neural Network", "Other"
];

const emptyForm = {
  name: "",
  version: "v1.0.0",
  model_type: "Classification",
  description: "",
  framework: "XGBoost",
  artifact_key: ""
};

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Request failed (${response.status})`);
  }
  return data;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, {
        year: "numeric", month: "short", day: "2-digit"
      });
}

export default function ModelRegistry({ currentUser }) {
  const isAdmin = String(currentUser?.role || "").trim().toLowerCase() === "admin";
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [selectedModel, setSelectedModel] = useState(null);
  const [formError, setFormError] = useState("");
  const [newModel, setNewModel] = useState(emptyForm);

  const loadModels = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/model-registry");
      setModels(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load the model registry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(""), 3500);
    return () => window.clearTimeout(timer);
  }, [success]);

  const stats = useMemo(() => ({
    total: models.length,
    development: models.filter(m => m.status === "Development").length,
    testing: models.filter(m => m.status === "Testing").length,
    production: models.filter(m => m.status === "Production").length,
    archived: models.filter(m => m.status === "Archived").length,
    verified: models.filter(m => m.artifact_exists).length
  }), [models]);

  const filteredModels = useMemo(() => {
    const query = search.trim().toLowerCase();
    return models.filter(model => {
      const matchesSearch = [
        model.name, model.version, model.model_type, model.framework
      ].some(value => String(value || "").toLowerCase().includes(query));
      return matchesSearch &&
        (statusFilter === "All" || model.status === statusFilter) &&
        (typeFilter === "All" || model.model_type === typeFilter);
    });
  }, [models, search, statusFilter, typeFilter]);

  const addModel = async event => {
    event.preventDefault();
    if (!isAdmin) return;
    setFormError("");
    setBusy(true);
    try {
      const payload = {
        name: newModel.name.trim(),
        version: newModel.version.trim(),
        model_type: newModel.model_type,
        description: newModel.description.trim(),
        framework: newModel.framework.trim() || "Not specified",
        artifact_key: newModel.artifact_key || null
      };
      const created = await apiRequest("/model-registry", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setModels(previous => [created, ...previous]);
      setNewModel(emptyForm);
      setShowForm(false);
      setSuccess("Model registered successfully.");
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (id, status) => {
    if (!isAdmin) return;
    setBusy(true);
    setError("");
    try {
      const updated = await apiRequest(`/model-registry/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setModels(previous => previous.map(m => m.id === id ? updated : m));
      setSelectedModel(updated);
      setSuccess("Lifecycle status updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteModel = async model => {
    if (!isAdmin) return;
    if (!window.confirm(`Remove "${model.name}" (${model.version}) from the registry? The artifact file itself will not be deleted.`)) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/model-registry/${model.id}`, { method: "DELETE" });
      setModels(previous => previous.filter(m => m.id !== model.id));
      if (selectedModel?.id === model.id) setSelectedModel(null);
      setSuccess("Registry entry removed. Model artifact was preserved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setTypeFilter("All");
  };

  return (
    <main className="registry-page">
      <header className="registry-header">
        <div>
          <span className="registry-tag">UPI TWIN / AI MODEL MANAGEMENT</span>
          <h1>Model Registry</h1>
          <p>Centralized inventory for model versions, artifacts and lifecycle governance.</p>
        </div>
        <div className="registry-header-actions">
          <button className="registry-refresh" onClick={loadModels} disabled={loading || busy} title="Refresh registry">
            <RefreshCw size={16} /> Refresh
          </button>
          {isAdmin && (
<button className="registry-add-button" onClick={() => { setShowForm(v => !v); setFormError(""); }}>
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? "Close Form" : "Register Model"}
          </button>
          )}
        </div>
      </header>

      <div className="registry-connection">
        <span className="registry-connection-dot" />
        <Database size={16} />
        <strong>Persistent registry</strong>
        <span>Connected through authenticated API</span>
        <span className="registry-connection-spacer" />
        <ShieldCheck size={16} />
        <span>Role-protected access</span>
      </div>

      {error && (
        <div className="registry-alert registry-alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={loadModels}>Retry</button>
        </div>
      )}
      {success && (
        <div className="registry-alert registry-alert-success">
          <CheckCircle2 size={18} /> {success}
        </div>
      )}

      <section className="registry-stats">
        {[
          { label: "Total Models", value: stats.total, note: "Registered entries", icon: BrainCircuit },
          { label: "Development", value: stats.development, note: "In development", icon: Code2 },
          { label: "Testing", value: stats.testing, note: "Under evaluation", icon: FlaskConical },
          { label: "Production", value: stats.production, note: "Production status", icon: Rocket }
        ].map(item => {
          const Icon = item.icon;
          return (
            <article className="registry-card" key={item.label}>
              <div className="registry-card-top"><span>{item.label}</span><Icon size={20} /></div>
              <h2>{loading ? "—" : item.value}</h2>
              <small>{item.note}</small>
            </article>
          );
        })}
      </section>

      <section className="registry-artifact-summary">
        <div className="registry-artifact-icon"><FileCheck2 size={20} /></div>
        <div>
          <strong>Artifact verification</strong>
          <p>{loading ? "Checking registered artifacts…" : `${stats.verified} of ${stats.total} registered entries currently have a verified artifact file.`}</p>
        </div>
        <span className="registry-artifact-count">{loading ? "—" : `${stats.verified}/${stats.total}`}</span>
      </section>

      {showForm && isAdmin && (
        <form className="registry-form" onSubmit={addModel}>
          <div className="registry-form-heading">
            <div><span>MODEL INVENTORY</span><h2>Register New Model</h2></div>
            <button type="button" className="registry-form-close" onClick={() => setShowForm(false)}><X size={19} /></button>
          </div>
          <div className="registry-form-grid">
            <div className="registry-field">
              <label>Model Name *</label>
              <input value={newModel.name} onChange={e => setNewModel({ ...newModel, name: e.target.value })} placeholder="e.g. UPI Fraud Classifier" required maxLength={100} />
            </div>
            <div className="registry-field">
              <label>Version *</label>
              <input value={newModel.version} onChange={e => setNewModel({ ...newModel, version: e.target.value })} placeholder="e.g. v1.0.0" required maxLength={30} />
            </div>
            <div className="registry-field">
              <label>Model Type</label>
              <select value={newModel.model_type} onChange={e => setNewModel({ ...newModel, model_type: e.target.value })}>
                {typeOptions.map(type => <option key={type}>{type}</option>)}
              </select>
            </div>
            <div className="registry-field">
              <label>Framework</label>
              <input value={newModel.framework} onChange={e => setNewModel({ ...newModel, framework: e.target.value })} placeholder="e.g. XGBoost, PyTorch" maxLength={80} />
            </div>
            <div className="registry-field registry-description-field">
              <label>Description</label>
              <textarea value={newModel.description} onChange={e => setNewModel({ ...newModel, description: e.target.value })} placeholder="Describe the model's purpose and intended use…" rows={3} maxLength={1000} />
            </div>
            <div className="registry-field registry-description-field">
              <label>Existing artifact (optional)</label>
              <select value={newModel.artifact_key} onChange={e => setNewModel({ ...newModel, artifact_key: e.target.value })}>
                <option value="">No artifact linked</option>
                <option value="upi_xgboost_v1">UPI XGBoost V1 — ml/upi_xgboost_v1.pkl</option>
                <option value="upi_fraud_model_v2">UPI Fraud Model V2 — ml/upi_fraud_model_v2.pkl</option>
              </select>
              <small>Only links an existing file. It does not load, retrain or deploy the model.</small>
            </div>
          </div>
          {formError && <div className="registry-form-error"><AlertCircle size={16} />{formError}</div>}
          <div className="registry-form-actions">
            <button type="button" className="registry-cancel" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="registry-save" disabled={busy}><Plus size={16} />{busy ? "Saving…" : "Register Model"}</button>
          </div>
        </form>
      )}

      <section className="registry-panel">
        <div className="registry-panel-header">
          <div>
            <span className="registry-section-tag">MODEL INVENTORY</span>
            <h2>Registered Models</h2>
            <p>Search, inspect and manage model metadata and lifecycle.</p>
          </div>
          <span className="registry-count">{loading ? "Loading…" : `${filteredModels.length} of ${models.length} models`}</span>
        </div>

        <div className="registry-toolbar">
          <div className="registry-search">
            <Search size={17} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, version, type or framework…" />
          </div>
          <select className="registry-filter" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {statusOptions.map(status => <option key={status}>{status}</option>)}
          </select>
          <select className="registry-filter" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
            <option value="All">All Types</option>
            {typeOptions.map(type => <option key={type}>{type}</option>)}
          </select>
          <button className="registry-clear" onClick={clearFilters}>Clear</button>
        </div>

        <div className="registry-table-wrap">
          <div className="registry-table">
            <div className="registry-row registry-table-heading">
              <span>Model Name</span><span>Version</span><span>Model Type</span><span>Lifecycle Status</span><span>Last Updated</span><span>Actions</span>
            </div>
            {filteredModels.map(model => (
              <div className="registry-row" key={model.id}>
                <span className="registry-model-name">
                  <span className="registry-model-icon"><Box size={17} /></span>
                  <span className="registry-model-label"><strong>{model.name}</strong><small>{model.artifact_exists ? "Artifact verified" : "Metadata only"}</small></span>
                </span>
                <span className="registry-version"><GitBranch size={13} />{model.version}</span>
                <span className="registry-type">{model.model_type}</span>
                <span className={`registry-status ${String(model.status).toLowerCase()}`}>{model.status}</span>
                <span className="registry-updated"><CalendarDays size={13} />{formatDate(model.updated_at)}</span>
                <span className="registry-row-actions">
                  <button title="View details" onClick={() => setSelectedModel(model)}><Eye size={16} /></button>
                  {isAdmin && (
                    <button title="Remove registry entry" className="registry-delete" disabled={busy} onClick={() => deleteModel(model)}><Trash2 size={16} /></button>
                  )}
                </span>
              </div>
            ))}
            {!loading && filteredModels.length === 0 && (
              <div className="registry-empty">
                <Layers3 size={28} />
                <strong>{models.length ? "No matching models found" : "Your registry is ready"}</strong>
                <p>{models.length ? "Try another search or clear the selected filters." : "Register an existing model artifact or add a model record to begin."}</p>
                {models.length ? <button onClick={clearFilters}>Clear Filters</button> : isAdmin ? <button onClick={() => setShowForm(true)}>Register your first model</button> : <p>No models are registered yet. Contact an administrator.</p>}
              </div>
            )}
            {loading && <div className="registry-loading"><RefreshCw size={18} /> Loading registry records…</div>}
          </div>
        </div>
      </section>

      {selectedModel && (
        <div className="registry-modal-backdrop" onClick={() => setSelectedModel(null)}>
          <section className="registry-detail-modal" onClick={e => e.stopPropagation()}>
            <div className="registry-detail-header">
              <div className="registry-detail-icon"><BrainCircuit size={23} /></div>
              <button className="registry-form-close" onClick={() => setSelectedModel(null)}><X size={19} /></button>
            </div>
            <span className="registry-section-tag">MODEL DETAILS</span>
            <h2>{selectedModel.name}</h2>
            <p className="registry-detail-description">{selectedModel.description || "No description provided."}</p>
            <div className="registry-detail-grid">
              <div><span>Version</span><strong>{selectedModel.version}</strong></div>
              <div><span>Model Type</span><strong>{selectedModel.model_type}</strong></div>
              <div><span>Framework</span><strong>{selectedModel.framework || "Not specified"}</strong></div>
              <div><span>Artifact</span><strong>{selectedModel.artifact_exists ? "Verified on disk" : "Not linked / missing"}</strong></div>
              <div><span>Artifact File</span><strong>{selectedModel.artifact_name || "—"}</strong></div>
              <div><span>File Size</span><strong>{selectedModel.artifact_size_bytes ? `${(selectedModel.artifact_size_bytes / 1024 / 1024).toFixed(2)} MB` : "—"}</strong></div>
              <div><span>Created</span><strong>{formatDate(selectedModel.created_at)}</strong></div>
              <div><span>Last Updated</span><strong>{formatDate(selectedModel.updated_at)}</strong></div>
            </div>
            <div className="registry-lifecycle">
                <label>Lifecycle Status</label>
                {isAdmin ? (
                  <select disabled={busy} value={selectedModel.status} onChange={e => updateStatus(selectedModel.id, e.target.value)}>
                    {statusOptions.map(status => <option key={status}>{status}</option>)}
                  </select>
                ) : (
                  <span className={`registry-status ${String(selectedModel.status).toLowerCase()}`}>
                    {selectedModel.status}
                  </span>
                )}
              </div>
            <div className="registry-detail-note"><AlertCircle size={16} />Lifecycle status is registry metadata only. It does not deploy, execute or promote a model.</div>
            <button className="registry-detail-done" onClick={() => setSelectedModel(null)}>Close Details</button>
          </section>
        </div>
      )}
      <div className="registry-note"><Clock size={15} /> Registry metadata is stored in SQLite. Artifact verification confirms file presence only; evaluation metrics and deployment are not inferred.</div>
    </main>
  );
}
