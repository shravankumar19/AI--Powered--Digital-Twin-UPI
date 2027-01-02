import { API_BASE as API } from "../config/api.js";
import { useCallback, useEffect, useState } from "react";
import {
  Wallet, Landmark, CreditCard, UserRound, AtSign,
  Pencil, Save, X, ShieldCheck, RefreshCw, CheckCircle2,
  ArrowDownLeft, ArrowUpRight, SlidersHorizontal, History,
  Activity, TrendingUp, Clock3, LockKeyhole, AlertTriangle,
  Plus, Minus, ArrowLeftRight, Sparkles
} from "lucide-react";



const banks = [
  { id: "BANK-001", name: "Virtual Bank Alpha" },
  { id: "BANK-002", name: "Virtual Bank Beta" },
  { id: "BANK-003", name: "Virtual Bank Gamma" },
];

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const dateText = value => {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      });
};

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || data.message || "Request failed.");
  }

  return data;
}

const inputClass = "dt-account-input";

export default function MyAccount() {
  const [account, setAccount] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [recipientUpi, setRecipientUpi] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferSaving, setTransferSaving] = useState(false);

  const [bankId, setBankId] = useState("BANK-001");
  const [upiId, setUpiId] = useState("");
  const [editing, setEditing] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [walletOpen, setWalletOpen] = useState(false);
  const [operation, setOperation] = useState("ADD_FUNDS");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [walletSaving, setWalletSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadAccount = useCallback(async () => {
    const data = await apiRequest("/my/demo-account");
    const nextAccount = data.account || null;
    setAccount(nextAccount);

    if (nextAccount) {
      setBankId(nextAccount.bank_id);
      setUpiId(nextAccount.upi_id);
    }

    return nextAccount;
  }, []);

  const loadActivity = useCallback(async () => {
    const results = await Promise.allSettled([
      apiRequest("/my/wallet/ledger"),
      apiRequest("/my/transactions"),
      apiRequest("/my/transfers"),
    ]);

    if (results[0].status === "fulfilled") {
      setLedger(results[0].value.entries || []);
    }

    if (results[1].status === "fulfilled") {
      setTransactions(results[1].value.transactions || []);
    }

    if (results[2].status === "fulfilled") {
      setTransfers(results[2].value.transfers || []);
    }

    const failures = results.filter(item => item.status === "rejected");
    if (failures.length) {
      console.warn("Some account activity could not be loaded:", failures);
    }
  }, []);

  const loadAll = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const nextAccount = await loadAccount();

      if (nextAccount) {
        await loadActivity();
      } else {
        setLedger([]);
        setTransactions([]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadAccount, loadActivity]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const createAccount = async () => {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await apiRequest("/my/demo-account", {
        method: "POST",
        body: JSON.stringify({ bank_id: bankId }),
      });

      setAccount(data.account);
      setUpiId(data.account.upi_id);
      setBankId(data.account.bank_id);
      await loadActivity();
      setMessage("Your DT-UPI demo account has been created.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    setBankId(account.bank_id);
    setUpiId(account.upi_id);
    setEditing(true);
    setError("");
    setMessage("");
  };

  const cancelEditing = () => {
    setBankId(account.bank_id);
    setUpiId(account.upi_id);
    setEditing(false);
  };

  const saveChanges = async () => {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await apiRequest("/my/demo-account", {
        method: "PUT",
        body: JSON.stringify({
          bank_id: bankId,
          upi_id: upiId.trim().toLowerCase(),
        }),
      });

      setAccount(data.account);
      setBankId(data.account.bank_id);
      setUpiId(data.account.upi_id);
      setEditing(false);
      setMessage(data.message || "Account details updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openWallet = selectedOperation => {
    setOperation(selectedOperation);
    setAmount("");
    setReason("");
    setError("");
    setMessage("");
    setWalletOpen(true);
  };

  const submitWalletOperation = async event => {
    event.preventDefault();

    const parsedAmount = Number(amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }

    if (!reason.trim()) {
      setError("Please provide a reason for this wallet operation.");
      return;
    }

    setWalletSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await apiRequest("/my/wallet/operations", {
        method: "POST",
        body: JSON.stringify({
          operation,
          amount: parsedAmount,
          reason: reason.trim(),
        }),
      });

      setAccount(previous =>
        previous ? { ...previous, simulated_balance: data.balance } : previous
      );

      setWalletOpen(false);
      setAmount("");
      setReason("");
      setMessage(data.message || "Demo wallet updated successfully.");

      await Promise.all([loadAccount(), loadActivity()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setWalletSaving(false);
    }
  };

  const submitPersonalTransfer = async event => {
    event.preventDefault();

    const amountValue = Number(transferAmount);
    const upi = recipientUpi.trim().toLowerCase();

    if (!/^[a-z0-9._-]{2,50}@[a-z0-9.-]{2,30}$/.test(upi)) {
      setError("Enter a valid DT-UPI demo UPI ID.");
      return;
    }

    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setError("Enter a valid transfer amount.");
      return;
    }

    setTransferSaving(true);
    setError("");
    setMessage("");

    try {
      const data = await apiRequest("/my/transfers", {
        method: "POST",
        body: JSON.stringify({
          recipient_upi_id: upi,
          amount: amountValue,
          idempotency_key: crypto.randomUUID(),
        }),
      });

      const transfer = data.transfer || {};
      const status = transfer.status || "UNKNOWN";
      setMessage(
        status === "COMPLETED"
          ? `Transfer completed. New balance: ${money(data.sender_balance)}`
          : `Transfer result: ${status}. No completed settlement unless approved.`
      );

      setRecipientUpi("");
      setTransferAmount("");
      await Promise.all([loadAccount(), loadActivity()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setTransferSaving(false);
    }
  };

  const balance = Number(account?.simulated_balance || 0);

  const normalizedLedger = ledger.map(item => ({
    ...item,
    operation: String(item.operation || "").trim().toUpperCase()
  }));

  const totalAdded = normalizedLedger
    .filter(item => item.operation === "ADD_FUNDS")
    .reduce((sum, item) => sum + Number(item.amount_paise || 0), 0) / 100;

  const totalWithdrawn = normalizedLedger
    .filter(item => item.operation === "WITHDRAW")
    .reduce((sum, item) => sum + Number(item.amount_paise || 0), 0) / 100;

  const latestActivity = [...ledger].sort(
    (a, b) => Number(b.id) - Number(a.id)
  ).slice(0, 6);

  const latestTransactions = transactions.slice(0, 5);

  const operationInfo = {
    ADD_FUNDS: {
      title: "Add demo funds",
      description: "Increase your simulated wallet balance.",
      button: "Add funds",
      icon: Plus,
      color: "green",
    },
    WITHDRAW: {
      title: "Withdraw demo funds",
      description: "Withdraw from your simulated wallet.",
      button: "Withdraw funds",
      icon: Minus,
      color: "orange",
    },
    ADJUSTMENT: {
      title: "Adjust wallet balance",
      description: "Set a new target balance for your demo wallet.",
      button: "Update balance",
      icon: SlidersHorizontal,
      color: "blue",
    },
  };

  const currentOperation = operationInfo[operation];
  const OperationIcon = currentOperation.icon;

  const detail = (label, value, Icon) => (
    <div className="dt-detail">
      <div className="dt-detail-label"><Icon size={15} />{label}</div>
      <strong>{value || "—"}</strong>
    </div>
  );

  return (
    <div className="dt-account-page">
      <style>{`
        .dt-account-page {
          --ink: #17243a;
          --muted: #8491a5;
          --blue: #2676ef;
          --line: #e8edf5;
          color: var(--ink);
          min-height: calc(100vh - 90px);
          padding: 28px 30px 48px;
          background: #f5f7fb;
        }
        .dt-account-wrap { max-width: 1180px; margin: auto; }
        .dt-account-top {
          display:flex; justify-content:space-between; align-items:center;
          flex-wrap:wrap; gap:16px; margin-bottom:24px;
        }
        .dt-eyebrow {
          color:#367ee7; font-size:10px; font-weight:900;
          letter-spacing:2px; margin-bottom:9px;
        }
        .dt-heading {
          margin:0; font-size:30px; font-weight:850;
          letter-spacing:-1.1px; color:#19273d;
        }
        .dt-subtitle {
          color:#8793a5; font-size:13px; line-height:1.6;
          margin:8px 0 0;
        }
        .dt-btn {
          display:inline-flex; align-items:center; justify-content:center;
          gap:8px; border:0; border-radius:11px; padding:11px 15px;
          font-size:12px; font-weight:750; cursor:pointer;
          transition:transform .18s, opacity .18s, background .18s;
        }
        .dt-btn:hover:not(:disabled) { transform:translateY(-1px); }
        .dt-btn:disabled { opacity:.55; cursor:not-allowed; }
        .dt-btn-primary { color:#fff; background:#2676ef; }
        .dt-btn-light { color:#43536c; background:#fff; border:1px solid #e2e8f1; }
        .dt-btn-dark { color:#fff; background:#172b4b; }
        .dt-wallet {
          position:relative; overflow:hidden; isolation:isolate;
          border-radius:23px; padding:28px 30px;
          color:#172b4b; min-height:230px;
          background:linear-gradient(135deg,#ffffff 0%,#f9fbff 65%,#edf4ff 100%);
          border:1px solid #e2eaf5;
          box-shadow:0 14px 36px rgba(30,55,90,.09);
          margin-bottom:19px;
        }
        .dt-wallet:before {
          content:""; position:absolute; width:310px; height:310px;
          border:1px solid rgba(38,118,239,.10); border-radius:50%;
          right:-75px; top:-155px; z-index:-1;
          box-shadow:0 0 0 32px rgba(38,118,239,.025),
                     0 0 0 68px rgba(38,118,239,.018);
        }
        .dt-wallet:after {
          content:""; position:absolute; width:200px; height:200px;
          background:rgba(54,143,255,.09); filter:blur(55px);
          right:15%; bottom:-120px; z-index:-1;
        }
        .dt-wallet-head {
          display:flex; align-items:center; justify-content:space-between;
          gap:15px; flex-wrap:wrap;
        }
        .dt-wallet-brand { display:flex; align-items:center; gap:12px; }
        .dt-wallet-logo {
          width:43px; height:43px; border-radius:13px;
          display:grid; place-items:center; color:#2878eb;
          background:#edf4ff; border:1px solid #dce9fb;
        }
        .dt-wallet-kicker { font-size:10px; letter-spacing:1.7px; font-weight:850; color:#647894; }
        .dt-wallet-bank { font-size:15px; font-weight:800; margin-top:4px; color:#172b4b; }
        .dt-demo-pill {
          display:flex; align-items:center; gap:7px;
          border:1px solid #d5e5fb;
          background:#edf5ff; color:#2869bd;
          padding:7px 11px; border-radius:30px;
          font-size:9px; letter-spacing:1.1px; font-weight:900;
        }
        .dt-balance-label {
          color:#71819a; font-size:10px; font-weight:850;
          letter-spacing:1.8px; margin-top:31px;
        }
        .dt-balance {
          color:#142b4d;
          font-size:clamp(30px,4vw,43px); font-weight:850;
          letter-spacing:-1.5px; margin-top:7px;
          overflow-wrap:anywhere;
        }
        .dt-wallet-foot {
          display:flex; justify-content:space-between; align-items:end;
          gap:15px; flex-wrap:wrap; margin-top:24px;
        }
        .dt-wallet-id { color:#71819a; font-size:11px; }
        .dt-wallet-id strong { display:block; color:#263c5b; margin-top:5px; font-size:12px; }
        .dt-wallet-actions { display:flex; flex-wrap:wrap; gap:9px; }
        .dt-wallet-action {
          display:inline-flex; align-items:center; gap:7px;
          border:1px solid #d7e4f5;
          background:#fff; color:#2869bd;
          padding:10px 13px; border-radius:10px;
          font-size:11px; font-weight:800; cursor:pointer;
          box-shadow:0 2px 6px rgba(30,55,90,.04);
        }
        .dt-wallet-action:hover {
          background:#edf5ff; border-color:#a9c9f5;
          transform:translateY(-1px);
        }
        .dt-metrics {
          display:grid; grid-template-columns:repeat(3,minmax(0,1fr));
          gap:13px; margin-bottom:19px;
        }
        .dt-metric {
          background:#fff; border:1px solid var(--line);
          border-radius:15px; padding:17px;
        }
        .dt-metric-top {
          display:flex; justify-content:space-between; align-items:center;
          color:#8491a5; font-size:10px; font-weight:800;
        }
        .dt-metric-icon {
          width:32px; height:32px; display:grid; place-items:center;
          border-radius:10px; background:#eef5ff; color:#337be6;
        }
        .dt-metric-value {
          color:#202f46; font-size:20px; font-weight:850;
          letter-spacing:-.5px; margin-top:12px;
        }
        .dt-metric-note { color:#a0aabc; font-size:10px; margin-top:5px; }
        .dt-section {
          background:#fff; border:1px solid var(--line);
          border-radius:17px; padding:21px; margin-bottom:17px;
          box-shadow:0 4px 14px rgba(24,43,73,.025);
          min-width:0;
        }
        .dt-section-head {
          display:flex; justify-content:space-between; align-items:center;
          gap:12px; flex-wrap:wrap; margin-bottom:17px;
        }
        .dt-section-title {
          display:flex; align-items:center; gap:9px;
          font-size:14px; font-weight:850; color:#24334a;
        }
        .dt-section-title svg { color:#367ce4; }
        .dt-section-caption { color:#98a3b3; font-size:10px; margin-top:5px; }
        .dt-details-grid {
          display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:11px;
        }
        .dt-detail {
          background:#f8faff; border:1px solid #edf1f7;
          border-radius:12px; padding:14px; min-width:0;
        }
        .dt-detail-label {
          display:flex; align-items:center; gap:7px;
          color:#8a97aa; font-size:9px; font-weight:850;
          letter-spacing:.6px;
        }
        .dt-detail strong {
          display:block; color:#26364d; font-size:12px;
          margin-top:10px; overflow-wrap:anywhere;
        }
        .dt-table { width:100%; border-collapse:collapse; }
        .dt-table th {
          color:#9aa5b4; font-size:9px; letter-spacing:.7px;
          text-align:left; font-weight:850; padding:10px 8px;
          border-bottom:1px solid #edf1f6;
        }
        .dt-table td {
          padding:13px 8px; border-bottom:1px solid #f0f3f7;
          color:#425169; font-size:11px; vertical-align:middle;
        }
        .dt-table tr:last-child td { border-bottom:0; }
        .dt-op-icon {
          width:30px; height:30px; border-radius:9px;
          display:inline-grid; place-items:center; vertical-align:middle;
          margin-right:9px;
        }
        .dt-op-green { background:#eaf8f0; color:#19945a; }
        .dt-op-orange { background:#fff3e9; color:#d97928; }
        .dt-op-blue { background:#edf4ff; color:#367de8; }
        .dt-empty {
          text-align:center; padding:27px 12px;
          color:#98a4b5; font-size:11px;
        }
        .dt-empty svg { display:block; margin:0 auto 9px; color:#9aacc4; }
        .dt-security {
          display:flex; align-items:flex-start; gap:12px;
          background:#fff9ed; border:1px solid #f6e5c3;
          border-radius:14px; padding:15px 16px;
          color:#795521; margin-top:5px;
        }
        .dt-security strong { display:block; font-size:11px; }
        .dt-security p { margin:5px 0 0; font-size:10px; line-height:1.6; color:#927447; }
        .dt-form-grid {
          display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:15px;
        }
        .dt-form-label {
          display:block; color:#596980; font-size:11px;
          font-weight:750; margin-bottom:7px;
        }
        .dt-account-input {
          width:100%; box-sizing:border-box; padding:12px 13px;
          border:1px solid #dfe6f0; border-radius:10px;
          background:#fff; color:#24344b; font-size:12px;
          outline-color:#3985ed;
        }
        .dt-modal-backdrop {
          position:fixed; inset:0; z-index:1000;
          display:grid; place-items:center; padding:18px;
          background:rgba(8,19,37,.60); backdrop-filter:blur(5px);
        }
        .dt-modal {
          width:min(100%,450px); background:#fff; border-radius:19px;
          padding:23px; box-shadow:0 25px 80px rgba(0,0,0,.25);
          animation:dt-modal-in .18s ease-out;
        }
        @keyframes dt-modal-in {
          from { opacity:0; transform:translateY(8px) scale(.985); }
          to { opacity:1; transform:translateY(0) scale(1); }
        }
        .dt-modal-top {
          display:flex; align-items:center; justify-content:space-between;
          gap:12px; margin-bottom:17px;
        }
        .dt-modal-icon {
          width:42px; height:42px; border-radius:12px;
          display:grid; place-items:center;
        }
        .dt-modal-close {
          border:0; background:#f1f4f8; color:#68768b;
          width:33px; height:33px; border-radius:9px; cursor:pointer;
        }
        .dt-alert {
          padding:11px 13px; border-radius:10px; font-size:11px;
          margin-top:14px; line-height:1.5;
        }
        .dt-alert-error { color:#a63838; background:#fff0ef; border:1px solid #f5d6d3; }
        .dt-alert-success { color:#18794e; background:#ecf9f1; border:1px solid #d2efdd; }
        .dt-muted { color:#94a0b0; font-size:10px; }
        @media(max-width:760px) {
          .dt-account-page { padding:20px 14px 38px; }
          .dt-heading { font-size:26px; }
          .dt-wallet { padding:22px 19px; }
          .dt-wallet-foot { align-items:flex-start; }
          .dt-wallet-actions { width:100%; }
          .dt-wallet-action { flex:1; justify-content:center; }
          .dt-metrics { grid-template-columns:1fr; gap:9px; }
          .dt-details-grid { grid-template-columns:1fr; }
          .dt-form-grid { grid-template-columns:1fr; }
          .dt-section { padding:16px; }
          .dt-table-wrap { overflow-x:auto; }
          .dt-table { min-width:510px; }
        }
      `}</style>

      <div className="dt-account-wrap">
        <div className="dt-account-top">
          <div>
            <div className="dt-eyebrow">DT-UPI / PERSONAL BANKING</div>
            <h1 className="dt-heading">My Account</h1>
            <p className="dt-subtitle">
              Your personal demo banking profile and digital wallet.
            </p>
          </div>

          <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
            <button
              className="dt-btn dt-btn-light"
              type="button"
              disabled={loading || refreshing}
              onClick={() => loadAll(true)}
            >
              <RefreshCw size={14} className={refreshing ? "dt-spinning" : ""} />
              Refresh
            </button>

            {account && !editing && (
              <button className="dt-btn dt-btn-primary" onClick={startEditing}>
                <Pencil size={14} /> Edit Account
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <section className="dt-section" style={{ padding: 35, textAlign: "center" }}>
            <RefreshCw size={22} />
            <p>Loading your secure demo account...</p>
          </section>
        ) : !account ? (
          <section className="dt-section">
            <div className="dt-wallet-logo" style={{ background: "#edf4ff", color: "#2878eb" }}>
              <Wallet size={25} />
            </div>
            <h2 style={{ fontSize: 19 }}>Create your DT-UPI demo account</h2>
            <p className="dt-subtitle">
              Choose a virtual bank to generate your personal demo account and UPI ID.
            </p>
            <div style={{ maxWidth: 440, marginTop: 20 }}>
              <label className="dt-form-label">Select demo bank</label>
              <select
                className={inputClass}
                value={bankId}
                onChange={event => setBankId(event.target.value)}
                disabled={saving}
              >
                {banks.map(bank => (
                  <option key={bank.id} value={bank.id}>{bank.name}</option>
                ))}
              </select>
              <button
                className="dt-btn dt-btn-primary"
                style={{ marginTop: 17 }}
                disabled={saving}
                onClick={createAccount}
              >
                <CreditCard size={15} />
                {saving ? "Creating..." : "Create Demo Account"}
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="dt-wallet">
              <div className="dt-wallet-head">
                <div className="dt-wallet-brand">
                  <div className="dt-wallet-logo"><Wallet size={22} /></div>
                  <div>
                    <div className="dt-wallet-kicker">DIGITAL WALLET</div>
                    <div className="dt-wallet-bank">{account.bank_name}</div>
                  </div>
                </div>
                <div className="dt-demo-pill">
                  <Sparkles size={12} /> DEMO ENVIRONMENT
                </div>
              </div>

              <div className="dt-balance-label">AVAILABLE SIMULATED BALANCE</div>
              <div className="dt-balance">{money(balance)}</div>

              <div className="dt-wallet-foot">
                <div className="dt-wallet-id">
                  DEMO ACCOUNT
                  <strong>{account.account_id}</strong>
                </div>

                <div className="dt-wallet-actions">
                  <button className="dt-wallet-action" onClick={() => openWallet("ADD_FUNDS")}>
                    <Plus size={15} /> Add Funds
                  </button>
                  <button className="dt-wallet-action" onClick={() => openWallet("WITHDRAW")}>
                    <ArrowUpRight size={15} /> Withdraw
                  </button>
                  <button className="dt-wallet-action" onClick={() => openWallet("ADJUSTMENT")}>
                    <SlidersHorizontal size={14} /> Adjust
                  </button>
                </div>
              </div>
            </section>

            <div className="dt-metrics">
              <div className="dt-metric">
                <div className="dt-metric-top">
                  TOTAL FUNDS ADDED
                  <span className="dt-metric-icon"><ArrowDownLeft size={16} /></span>
                </div>
                <div className="dt-metric-value">{money(totalAdded)}</div>
                <div className="dt-metric-note">Recorded wallet deposits</div>
              </div>

              <div className="dt-metric">
                <div className="dt-metric-top">
                  TOTAL WITHDRAWN
                  <span className="dt-metric-icon" style={{ background: "#fff3e9", color: "#d97928" }}>
                    <ArrowUpRight size={16} />
                  </span>
                </div>
                <div className="dt-metric-value">{money(totalWithdrawn)}</div>
                <div className="dt-metric-note">Recorded wallet withdrawals</div>
              </div>

              <div className="dt-metric">
                <div className="dt-metric-top">
                  WALLET OPERATIONS
                  <span className="dt-metric-icon" style={{ background: "#f1edff", color: "#7657cf" }}>
                    <Activity size={16} />
                  </span>
                </div>
                <div className="dt-metric-value">{ledger.length}</div>
                <div className="dt-metric-note">Ledger entries returned by backend</div>
              </div>
            </div>

            <section className="dt-section">
              <div className="dt-section-head">
                <div>
                  <div className="dt-section-title">
                    <Landmark size={17} /> Account Information
                  </div>
                  <div className="dt-section-caption">Your registered DT-UPI demo banking details</div>
                </div>
                {!editing && (
                  <button className="dt-btn dt-btn-light" onClick={startEditing}>
                    <Pencil size={13} /> Edit details
                  </button>
                )}
              </div>

              <div className="dt-details-grid">
                {detail("ACCOUNT HOLDER", account.user_name, UserRound)}
                {detail("DEMO ACCOUNT ID", account.account_id, CreditCard)}
                {detail("DEMO UPI ID", account.upi_id, AtSign)}
                {detail("VIRTUAL BANK", account.bank_name, Landmark)}
                {detail("ACCOUNT TYPE", "DT-UPI Simulation", Wallet)}
                {detail("ACCOUNT CREATED", dateText(account.created_at), Clock3)}
              </div>
            </section>

            {editing && (
              <section className="dt-section">
                <div className="dt-section-head">
                  <div className="dt-section-title"><Pencil size={16} /> Edit Account Details</div>
                  <button className="dt-modal-close" onClick={cancelEditing} aria-label="Close editing">
                    <X size={16} />
                  </button>
                </div>

                <div className="dt-form-grid">
                  <div>
                    <label className="dt-form-label">Virtual bank</label>
                    <select
                      className={inputClass}
                      value={bankId}
                      onChange={event => setBankId(event.target.value)}
                      disabled={saving}
                    >
                      {banks.map(bank => (
                        <option key={bank.id} value={bank.id}>{bank.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="dt-form-label">Demo UPI ID</label>
                    <input
                      className={inputClass}
                      value={upiId}
                      onChange={event => setUpiId(event.target.value)}
                      maxLength={80}
                      placeholder="yourname@dtupi"
                      disabled={saving}
                    />
                  </div>
                </div>

                <p className="dt-muted" style={{ lineHeight: 1.6, marginTop: 13 }}>
                  Your generated account ID, holder name and wallet balance cannot be edited here.
                </p>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 17 }}>
                  <button className="dt-btn dt-btn-light" onClick={cancelEditing} disabled={saving}>
                    <X size={14} /> Cancel
                  </button>
                  <button
                    className="dt-btn dt-btn-primary"
                    onClick={saveChanges}
                    disabled={saving || !upiId.trim()}
                  >
                    <Save size={14} /> {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </section>
            )}

            <section className="dt-section">
              <div className="dt-section-head">
                <div>
                  <div className="dt-section-title"><ArrowLeftRight size={17} /> Send Money</div>
                  <div className="dt-section-caption">
                    Transfer demo funds to another registered DT-UPI simulation account.
                  </div>
                </div>
                <span className="dt-demo-pill"><ShieldCheck size={12} /> AI RISK CHECK</span>
              </div>

              <form onSubmit={submitPersonalTransfer}>
                <div className="dt-form-grid">
                  <div>
                    <label className="dt-form-label">Recipient demo UPI ID</label>
                    <input
                      className={inputClass}
                      value={recipientUpi}
                      onChange={event => setRecipientUpi(event.target.value)}
                      placeholder="recipient@dtupi"
                      maxLength={80}
                      required
                      disabled={transferSaving}
                    />
                  </div>
                  <div>
                    <label className="dt-form-label">Amount (₹)</label>
                    <input
                      className={inputClass}
                      type="number"
                      min="0.01"
                      max="10000000"
                      step="0.01"
                      inputMode="decimal"
                      value={transferAmount}
                      onChange={event => setTransferAmount(event.target.value)}
                      placeholder="Enter amount"
                      required
                      disabled={transferSaving}
                    />
                  </div>
                </div>

                <div className="dt-muted" style={{ marginTop: 12, lineHeight: 1.6 }}>
                  Current balance: {money(balance)}. XGBoost V1 evaluates the transfer.
                  APPROVE may settle the demo transfer; REVIEW remains pending and BLOCK is rejected.
                  This is not a real bank or UPI payment.
                </div>

                <button
                  className="dt-btn dt-btn-primary"
                  type="submit"
                  style={{ marginTop: 16 }}
                  disabled={transferSaving || !recipientUpi.trim() || !transferAmount}
                >
                  <ArrowLeftRight size={15} />
                  {transferSaving ? "Evaluating transfer..." : "Review & Send Demo Money"}
                </button>
              </form>
            </section>

            <section className="dt-section">
              <div className="dt-section-head">
                <div>
                  <div className="dt-section-title"><History size={17} /> Personal Transfer History</div>
                  <div className="dt-section-caption">
                    Sent and received demo transfers, including AI review outcomes.
                  </div>
                </div>
                <span className="dt-muted">{transfers.length} records loaded</span>
              </div>

              {transfers.length ? (
                <div className="dt-table-wrap">
                  <table className="dt-table">
                    <thead>
                      <tr>
                        <th>DIRECTION</th>
                        <th>COUNTERPARTY</th>
                        <th>AMOUNT</th>
                        <th>AI DECISION</th>
                        <th>SETTLEMENT STATUS</th>
                        <th>DATE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transfers.slice(0, 30).map(item => (
                        <tr key={item.transfer_id}>
                          <td><strong>{item.direction || "TRANSFER"}</strong></td>
                          <td>{item.counterparty_name || "DT-UPI user"}</td>
                          <td style={{ fontWeight: 800 }}>{money(item.amount)}</td>
                          <td>{item.decision || "—"}</td>
                          <td>{String(item.status || "—").replaceAll("_", " ")}</td>
                          <td>{dateText(item.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="dt-empty">
                  <History size={23} />
                  No personal transfers recorded yet.
                </div>
              )}
            </section>

            <section className="dt-section">
              <div className="dt-section-head">
                <div>
                  <div className="dt-section-title"><History size={17} /> Wallet Activity</div>
                  <div className="dt-section-caption">Actual operations recorded in your wallet ledger</div>
                </div>
                <span className="dt-muted">{ledger.length} records loaded</span>
              </div>

              {latestActivity.length ? (
                <div className="dt-table-wrap">
                  <table className="dt-table">
                    <thead>
                      <tr>
                        <th>OPERATION</th>
                        <th>AMOUNT</th>
                        <th>NEW BALANCE</th>
                        <th>REASON</th>
                        <th>DATE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latestActivity.map(item => {
                        const isAdd = item.operation === "ADD_FUNDS";
                        const isWithdraw = item.operation === "WITHDRAW";
                        const iconClass = isAdd ? "dt-op-green" : isWithdraw ? "dt-op-orange" : "dt-op-blue";
                        const Icon = isAdd ? ArrowDownLeft : isWithdraw ? ArrowUpRight : SlidersHorizontal;

                        return (
                          <tr key={item.id}>
                            <td>
                              <span className={`dt-op-icon ${iconClass}`}><Icon size={15} /></span>
                              <strong>{isAdd ? "Funds added" : isWithdraw ? "Withdrawal" : "Adjustment"}</strong>
                            </td>
                            <td style={{ fontWeight: 800 }}>
                              {money(Number(item.amount_paise || 0) / 100)}
                            </td>
                            <td style={{ fontWeight: 750 }}>
                              {money(Number(item.balance_after_paise || 0) / 100)}
                            </td>
                            <td>{item.reason}</td>
                            <td>{dateText(item.created_at)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="dt-empty">
                  <History size={23} />
                  No wallet activity yet. Your future wallet operations will appear here.
                </div>
              )}
            </section>

            <section className="dt-section">
              <div className="dt-section-head">
                <div>
                  <div className="dt-section-title"><ArrowLeftRight size={17} /> Recent Transactions</div>
                  <div className="dt-section-caption">Transactions associated with your signed-in account</div>
                </div>
                <span className="dt-muted">{transactions.length} records loaded</span>
              </div>

              {latestTransactions.length ? (
                <div className="dt-table-wrap">
                  <table className="dt-table">
                    <thead>
                      <tr>
                        <th>TRANSACTION</th>
                        <th>MERCHANT</th>
                        <th>AMOUNT</th>
                        <th>STATUS</th>
                        <th>DATE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latestTransactions.map((item, index) => (
                        <tr key={item.id ?? index}>
                          <td><strong>{item.transaction_type || item.type || "Transaction"}</strong></td>
                          <td>{item.merchant || item.merchant_name || "—"}</td>
                          <td style={{ fontWeight: 800 }}>{money(item.amount)}</td>
                          <td>{item.status || item.transaction_status || "Recorded"}</td>
                          <td>{dateText(item.created_at || item.timestamp || item.date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="dt-empty">
                  <Activity size={23} />
                  No personal transactions available yet.
                </div>
              )}
            </section>

            <div className="dt-security">
              <LockKeyhole size={19} style={{ flexShrink: 0 }} />
              <div>
                <strong>DT-UPI Simulation Security Notice</strong>
                <p>
                  This wallet uses fictional demo funds for project simulation.
                  It is not connected to a real bank and cannot transfer real money.
                  Never enter or share real card numbers, CVV, ATM PIN, UPI PIN,
                  OTP or banking passwords in this project.
                </p>
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="dt-alert dt-alert-error" role="alert">{error}</div>
        )}
        {message && (
          <div className="dt-alert dt-alert-success" role="status">
            <CheckCircle2 size={15} style={{ verticalAlign: "middle", marginRight: 7 }} />
            {message}
          </div>
        )}
      </div>

      {walletOpen && account && (
        <div
          className="dt-modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !walletSaving) {
              setWalletOpen(false);
            }
          }}
        >
          <section className="dt-modal" role="dialog" aria-modal="true" aria-labelledby="dt-wallet-modal-title">
            <div className="dt-modal-top">
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                <div className={`dt-modal-icon ${currentOperation.color === "green" ? "dt-op-green" : currentOperation.color === "orange" ? "dt-op-orange" : "dt-op-blue"}`}>
                  <OperationIcon size={20} />
                </div>
                <div>
                  <h2 id="dt-wallet-modal-title" style={{ fontSize: 17, margin: 0 }}>
                    {currentOperation.title}
                  </h2>
                  <p className="dt-muted" style={{ margin: "5px 0 0" }}>
                    DT-UPI simulated wallet
                  </p>
                </div>
              </div>
              <button
                className="dt-modal-close"
                onClick={() => setWalletOpen(false)}
                disabled={walletSaving}
                aria-label="Close wallet operation"
              >
                <X size={17} />
              </button>
            </div>

            <p style={{ color: "#8190a4", fontSize: 11, lineHeight: 1.6 }}>
              {currentOperation.description}
            </p>

            <div style={{
              background: "#f4f7fc", borderRadius: 11, padding: 13,
              margin: "15px 0 18px",
            }}>
              <div className="dt-muted">CURRENT DEMO BALANCE</div>
              <strong style={{ display: "block", fontSize: 20, marginTop: 5 }}>
                {money(balance)}
              </strong>
            </div>

            <form onSubmit={submitWalletOperation}>
              <label className="dt-form-label">
                {operation === "ADJUSTMENT" ? "New target balance (₹)" : "Amount (₹)"}
              </label>
              <input
                className={inputClass}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="10000000"
                step="0.01"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                placeholder="Enter amount"
                required
                disabled={walletSaving}
              />

              <label className="dt-form-label" style={{ marginTop: 15 }}>
                Reason for this operation
              </label>
              <textarea
                className={inputClass}
                rows={3}
                maxLength={200}
                value={reason}
                onChange={event => setReason(event.target.value)}
                placeholder="Enter a short reason..."
                required
                disabled={walletSaving}
                style={{ resize: "vertical" }}
              />
              <div className="dt-muted" style={{ textAlign: "right", marginTop: 5 }}>
                {reason.length}/200
              </div>

              <div className="dt-alert" style={{
                background: "#fff8e9", color: "#8b6426",
                border: "1px solid #f4e5c5", marginTop: 13,
              }}>
                <AlertTriangle size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
                This operation changes fictional demo funds only.
              </div>

              {error && <div className="dt-alert dt-alert-error">{error}</div>}

              <div style={{ display: "flex", gap: 9, justifyContent: "flex-end", marginTop: 19 }}>
                <button
                  type="button"
                  className="dt-btn dt-btn-light"
                  onClick={() => setWalletOpen(false)}
                  disabled={walletSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="dt-btn dt-btn-primary"
                  disabled={walletSaving || !amount || !reason.trim()}
                >
                  {walletSaving ? "Processing..." : currentOperation.button}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
