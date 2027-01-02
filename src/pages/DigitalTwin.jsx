import { API_BASE as API_URL } from "../config/api.js";

import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Building2, Users, Store, Wallet, Activity, RefreshCw,
  Server, ShieldCheck, AlertTriangle, Database, CreditCard,
  MousePointerClick, X, ArrowUpRight, Search, Clock,
  TrendingUp, Network
} from "lucide-react";
import "./DigitalTwin.css";
import ModelIntelligence from "./ModelIntelligence";


const MAX_VISIBLE_EDGES = 12;

const normalizeSearch = value =>
  String(value || "").toLowerCase().replace(/[\s_-]+/g, "");

export default function DigitalTwin({ currentUser }) {
  const [network, setNetwork] = useState({
    banks: [],
    accounts: [],
    merchants: [],
    transactions: []
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selected, setSelected] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [search, setSearch] = useState("");

  const isSimulationUser = currentUser?.role === "simulation_user";

  const fetchNetwork = useCallback(async () => {
    try {
      let networkData;
      let transactionData;

      if (isSimulationUser) {
        const response = await fetch(`${API_URL}/my/network`, {
          credentials: "include"
        });

        if (!response.ok) {
          throw new Error(
            `Unable to retrieve your Digital Twin data: ${response.status}`
          );
        }

        networkData = await response.json();
        transactionData = networkData.transactions;
      } else {
        const [networkResponse, transactionResponse] = await Promise.all([
          fetch(`${API_URL}/network`, { credentials: "include" }),
          fetch(`${API_URL}/transactions`, { credentials: "include" })
        ]);

        if (!networkResponse.ok || !transactionResponse.ok) {
          throw new Error(
            `Unable to retrieve Digital Twin data. Network: ${networkResponse.status}, Transactions: ${transactionResponse.status}`
          );
        }

        networkData = await networkResponse.json();
        transactionData = await transactionResponse.json();
      }

      if (
        !Array.isArray(networkData.banks) ||
        !Array.isArray(networkData.accounts) ||
        !Array.isArray(networkData.merchants) ||
        !Array.isArray(transactionData)
      ) {
        throw new Error("Invalid data received from backend.");
      }

      setNetwork({
        banks: networkData.banks,
        accounts: networkData.accounts,
        merchants: networkData.merchants,
        transactions: transactionData.map(tx => ({
          ...tx,
          transaction_type: tx.transaction_type || tx.type || "UNKNOWN"
        }))
      });

      setError("");
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Digital Twin fetch error:", err);
      setError(err.message || "Backend connection failed.");
    } finally {
      setLoading(false);
    }
  }, [isSimulationUser]);

  useEffect(() => {
    fetchNetwork();
    const timer = setInterval(fetchNetwork, 30000);
    return () => clearInterval(timer);
  }, [fetchNetwork]);

  const { banks, accounts, merchants, transactions } = network;

  const totalAmount = useMemo(
    () => transactions.reduce((sum, tx) => sum + Number(tx.amount || 0), 0),
    [transactions]
  );

  const alertCount = useMemo(
    () => transactions.filter(tx => tx.decision !== "APPROVE").length,
    [transactions]
  );

  const graph = useMemo(() => {
    // Three balanced bank columns with wider account spacing.
    const centers = [16, 50, 84];

    const bankNodes = banks.map((bank, index) => ({
      ...bank,
      x: centers[index % centers.length],
      y: 9
    }));

    const accountGroups = new Map();

    accounts.forEach(account => {
      const group = accountGroups.get(account.bank_id) || [];
      group.push(account);
      accountGroups.set(account.bank_id, group);
    });

    const bankIndexes = new Map(
      banks.map((bank, index) => [bank.bank_id, index])
    );

    const accountNodes = accounts.map(account => {
      const bankIndex = bankIndexes.get(account.bank_id) ?? 0;
      const group = accountGroups.get(account.bank_id) || [];
      const localIndex = group.findIndex(
        item => item.account_id === account.account_id
      );

      return {
        ...account,
        x: centers[bankIndex] + (localIndex % 2 === 0 ? -7.5 : 7.5),
        y: 28 + Math.floor(localIndex / 2) * 12.5
      };
    });

    const merchantNodes = merchants.map((merchant, index) => ({
      ...merchant,
      x: merchants.length === 1
        ? 50
        : 9 + index * (82 / (merchants.length - 1)),
      y: 92
    }));

    return { bankNodes, accountNodes, merchantNodes };
  }, [banks, accounts, merchants]);

  const accountMap = useMemo(
    () => new Map(graph.accountNodes.map(item => [item.account_id, item])),
    [graph.accountNodes]
  );

  const bankMap = useMemo(
    () => new Map(graph.bankNodes.map(item => [item.bank_id, item])),
    [graph.bankNodes]
  );

  const merchantMap = useMemo(
    () => new Map(graph.merchantNodes.map(item => [item.merchant_id, item])),
    [graph.merchantNodes]
  );

  const merchantTransactionCounts = useMemo(() => {
    const counts = new Map();

    transactions.forEach(tx => {
      const id = tx.receiver_merchant_id;
      if (id) counts.set(id, (counts.get(id) || 0) + 1);
    });

    return counts;
  }, [transactions]);

  const selectedData = useMemo(() => {
    if (!selected) return null;

    let relatedAccounts = [];
    let relatedTransactions = [];
    let title = selected.id;
    let subtitle = "";

    if (selected.type === "bank") {
      const bank = banks.find(item => item.bank_id === selected.id);
      title = bank?.bank_name || selected.id;
      subtitle = "Virtual Bank";

      relatedAccounts = accounts.filter(
        item => item.bank_id === selected.id
      );

      const ids = new Set(
        relatedAccounts.map(item => item.account_id)
      );

      relatedTransactions = transactions.filter(
        tx => ids.has(tx.sender_account_id)
      );
    }

    if (selected.type === "account") {
      const account = accounts.find(
        item => item.account_id === selected.id
      );

      title = account?.account_id || selected.id;
      subtitle = account?.user_name || "Virtual Account";
      relatedAccounts = account ? [account] : [];

      relatedTransactions = transactions.filter(
        tx => tx.sender_account_id === selected.id
      );
    }

    if (selected.type === "merchant") {
      const merchant = merchants.find(
        item => item.merchant_id === selected.id
      );

      title = merchant?.merchant_name || selected.id;
      subtitle = "Virtual Merchant";

      relatedTransactions = transactions.filter(
        tx => tx.receiver_merchant_id === selected.id
      );

      const ids = new Set(
        relatedTransactions.map(tx => tx.sender_account_id)
      );

      relatedAccounts = accounts.filter(
        item => ids.has(item.account_id)
      );
    }

    return {
      title,
      subtitle,
      accounts: relatedAccounts,
      transactions: relatedTransactions
    };
  }, [selected, banks, accounts, merchants, transactions]);

  const relatedAccountIds = useMemo(
    () => new Set(selectedData?.accounts.map(a => a.account_id) || []),
    [selectedData]
  );

  const relatedTransactionIds = useMemo(
    () => new Set(
      selectedData?.transactions.map(tx => tx.transaction_id) || []
    ),
    [selectedData]
  );

  // Draw only the latest 12 transaction connections.
  // All transactions remain available in the explorer.
  const visibleTransactionEdges = useMemo(() => {
    const recent = transactions.slice(0, MAX_VISIBLE_EDGES);
    const merchantGroups = new Map();

    recent.forEach(tx => {
      const id = tx.receiver_merchant_id;
      if (!id) return;

      const group = merchantGroups.get(id) || [];
      group.push(tx);
      merchantGroups.set(id, group);
    });

    const positions = new Map();

    return recent.map(tx => {
      const account = accountMap.get(tx.sender_account_id);
      const merchant = merchantMap.get(tx.receiver_merchant_id);

      if (!account || !merchant) return null;

      const id = tx.receiver_merchant_id;
      const position = positions.get(id) || 0;
      const group = merchantGroups.get(id) || [];

      positions.set(id, position + 1);

      const spread = group.length > 1
        ? (position / (group.length - 1) - 0.5) * 12
        : 0;

      return {
        id: tx.transaction_id,
        account,
        merchant,
        targetX: Math.max(4, Math.min(96, merchant.x + spread)),
        middleY: account.y + (merchant.y - account.y) * 0.55,
        decision: tx.decision,
        active: !selected ||
          relatedTransactionIds.has(tx.transaction_id)
      };
    }).filter(Boolean);
  }, [
    transactions,
    accountMap,
    merchantMap,
    selected,
    relatedTransactionIds
  ]);

  const filteredTransactions = useMemo(() => {
    if (!selectedData) return [];

    const query = normalizeSearch(search);

    return selectedData.transactions.filter(tx => {
      const fields = [
        tx.transaction_id,
        tx.decision,
        tx.transaction_type,
        tx.merchant,
        tx.sender_account_id,
        tx.bank_id,
        tx.receiver_merchant_id
      ];

      return fields.some(field =>
        normalizeSearch(field).includes(query)
      );
    });
  }, [selectedData, search]);

  const selectedBank = selectedTransaction
    ? banks.find(bank => bank.bank_id === selectedTransaction.bank_id)
    : null;

  function chooseNode(type, id) {
    setSelected({ type, id });
    setSelectedTransaction(null);
    setSearch("");
  }

  function clearSelection() {
    setSelected(null);
    setSelectedTransaction(null);
    setSearch("");
  }

  function decisionColor(decision) {
    if (decision === "BLOCK") return "#ef4444";
    if (decision === "REVIEW") return "#f59e0b";
    return "#16a34a";
  }

  function amount(value) {
    return Number(value || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2
    });
  }

  function timestamp(value) {
    if (!value) return "Not available";
    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? String(value)
      : date.toLocaleString("en-IN");
  }

  function probability(value) {
    if (value === null || value === undefined) return "Not provided";
    return `${(Number(value) * 100).toFixed(4)}%`;
  }

  function riskPercentage(value) {
    if (value === null || value === undefined) return "Not provided";
    return `${Number(value).toFixed(2)}%`;
  }

  return (
    <div className="twin-page">
      <div className="twin-header">
        <div>
          <span className="twin-eyebrow">VIRTUAL FINANCIAL ECOSYSTEM</span>
          <h1>Digital Twin Network</h1>
          <p>
            Explore virtual banks, accounts, merchants and AI-analyzed transactions.
          </p>
        </div>

        <button
          className="twin-primary-btn"
          onClick={() => {
            setLoading(true);
            fetchNetwork();
          }}
          disabled={loading}
        >
          <RefreshCw size={17} />
          {loading ? "Refreshing..." : "Refresh Network"}
        </button>
      </div>

      {error && (
        <div className="twin-panel twin-error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      <div className="twin-stats-grid">
        {[
          { name: "Virtual Banks", count: banks.length, icon: Building2 },
          { name: "Virtual Accounts", count: accounts.length, icon: Users },
          { name: "Merchant Nodes", count: merchants.length, icon: Store },
          { name: "Transaction Events", count: transactions.length, icon: Activity }
        ].map(item => {
          const Icon = item.icon;

          return (
            <div className="twin-stat-card" key={item.name}>
              <div className="twin-stat-top">
                <span>{item.name}</span>
                <Icon size={21} />
              </div>
              <h2>{loading ? "..." : item.count.toLocaleString("en-IN")}</h2>
              <small>Saved database records</small>
            </div>
          );
        })}
      </div>

      <ModelIntelligence transactions={transactions} />

      <section className="twin-panel">
        <div className="twin-panel-heading">
          <div>
            <h2><Network size={20} /> Payment Network Topology</h2>
            <p>Click a bank, account or merchant to explore its connections.</p>
          </div>

          <span className="twin-demo-badge">
            ● {error ? "CONNECTION ERROR" : "DATABASE CONNECTED"}
          </span>
        </div>

        <div className="twin-canvas">
          <svg
            className="twin-lines"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {graph.accountNodes.map(account => {
              const bank = bankMap.get(account.bank_id);
              if (!bank) return null;

              const active =
                !selected ||
                (selected.type === "bank" && selected.id === account.bank_id) ||
                relatedAccountIds.has(account.account_id);

              return (

<line
  key={`bank-${account.account_id}`}
  className="twin-bank-link"
  x1={bank.x}
  y1={bank.y + 5}
  x2={account.x}
  y2={account.y - 4}
  opacity={active ? 0.85 : 0.08}
/>

              );
            })}


{visibleTransactionEdges.map((edge, index) => {
  const decision = String(edge.decision || "APPROVE").toLowerCase();

  const path = `M ${edge.account.x} ${edge.account.y + 4}
    C ${edge.account.x} ${edge.middleY},
    ${edge.targetX} ${edge.middleY},
    ${edge.targetX} ${edge.merchant.y - 5}`;

  return (
    <g
      key={edge.id || index}
      opacity={edge.active ? 1 : 0.08}
    >
      <path
        d={path}
        className={`twin-transaction-route route-${decision}`}
      />

      <path
        d={path}
        className={`twin-transaction-particle particle-${decision}`}
      />
    </g>
  );
})}

          </svg>

          {graph.bankNodes.map(bank => (
            <button
              type="button"
              key={bank.bank_id}
              className={`twin-node twin-bank ${
                selected?.type === "bank" && selected.id === bank.bank_id
                  ? "twin-node-selected" : ""
              } ${
                selected && selectedData &&
                !selectedData.accounts.some(a => a.bank_id === bank.bank_id)
                  ? "twin-node-dimmed" : ""
              }`}
              style={{ left: `${bank.x}%`, top: `${bank.y}%` }}
              onClick={() => chooseNode("bank", bank.bank_id)}
            >
              <Building2 size={20} />
              <strong>{bank.bank_name}</strong>
              <span>{bank.bank_id}</span>
            </button>
          ))}

          {graph.accountNodes.map(account => (
            <button
              type="button"
              key={account.account_id}
              className={`twin-node twin-account ${
                selected?.type === "account" && selected.id === account.account_id
                  ? "twin-node-selected" : ""
              } ${
                selected && !relatedAccountIds.has(account.account_id)
                  ? "twin-node-dimmed" : ""
              }`}
              style={{ left: `${account.x}%`, top: `${account.y}%` }}
              onClick={() => chooseNode("account", account.account_id)}
              title={`${account.user_name} | ${account.bank_id}`}
            >
              <CreditCard size={15} />
              <strong>{account.account_id}</strong>
              <span>{account.user_name}</span>
            </button>
          ))}

          {graph.merchantNodes.map(merchant => {
            const count =
              merchantTransactionCounts.get(merchant.merchant_id) || 0;

            const isDimmed =
              selected &&
              selected.type !== "merchant" &&
              !selectedData?.transactions.some(
                tx => tx.receiver_merchant_id === merchant.merchant_id
              );

            return (
              <button
                type="button"
                key={merchant.merchant_id}
                className={`twin-node twin-merchant ${
                  selected?.type === "merchant" &&
                  selected.id === merchant.merchant_id
                    ? "twin-node-selected" : ""
                } ${isDimmed ? "twin-node-dimmed" : ""}`}
                style={{ left: `${merchant.x}%`, top: `${merchant.y}%` }}
                onClick={() => chooseNode("merchant", merchant.merchant_id)}
              >
                <Store size={20} />
                <strong>{merchant.merchant_name}</strong>
                <span>{count} transactions</span>
              </button>
            );
          })}

          {!loading && banks.length === 0 && (
            <div className="network-placeholder">
              <AlertTriangle size={32} />
              <p>No virtual banks found</p>
            </div>
          )}

          {!loading && transactions.length === 0 && (
            <div className="network-placeholder">
              <Database size={40} />
              <p>No transaction events available</p>
              <span>Run the Simulator to populate the network.</span>
            </div>
          )}
        </div>

        <div className="twin-legend">
          <span><i className="legend-bank" /> Virtual banks</span>
          <span><i className="legend-account" /> Accounts</span>
          <span><i className="legend-merchant" /> Merchants</span>
          <span><i className="legend-transaction" /> Transactions</span>
        </div>

        <div className="twin-selection-hint">
          <MousePointerClick size={16} />
          Click any network node to explore its connections.
          {selected && (
            <button type="button" onClick={clearSelection}>
              Reset selection
            </button>
          )}
        </div>
      </section>

      {selected && selectedData && (
        <div
          className="twin-explorer-backdrop"
          onClick={event => {
            if (event.target === event.currentTarget) clearSelection();
          }}
        >
          <aside
            className="twin-explorer-drawer"
            onClick={event => event.stopPropagation()}
          >
            <div className="twin-explorer-header">
              <div>
                <span className="twin-eyebrow">NETWORK EXPLORER</span>
                <h2>{selectedData.title}</h2>
                <p>{selectedData.subtitle}</p>
              </div>

              <button
                type="button"
                className="twin-explorer-close"
                onClick={clearSelection}
                aria-label="Close explorer"
              >
                <X size={19} />
              </button>
            </div>

            <div className="twin-explorer-stats">
              <div className="twin-stat-card">
                <small>Connected accounts</small>
                <h2>{selectedData.accounts.length}</h2>
              </div>
              <div className="twin-stat-card">
                <small>Related transactions</small>
                <h2>{selectedData.transactions.length}</h2>
              </div>
              <div className="twin-stat-card">
                <small>Review / Block alerts</small>
                <h2>
                  {selectedData.transactions.filter(
                    tx => tx.decision !== "APPROVE"
                  ).length}
                </h2>
              </div>
            </div>

            <div className="twin-explorer-section">
              <h3><Users size={17} /> Connected Accounts</h3>

              {selectedData.accounts.length ? (
                <div className="twin-selected-list">
                  {selectedData.accounts.map(account => (
                    <button
                      type="button"
                      key={account.account_id}
                      onClick={() => chooseNode("account", account.account_id)}
                    >
                      <CreditCard size={17} />
                      <span>
                        <strong>{account.account_id}</strong>
                        <small>{account.user_name} · {account.bank_id}</small>
                      </span>
                      <ArrowUpRight size={15} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="twin-note">No connected accounts found.</p>
              )}
            </div>

            <div className="twin-explorer-section">
              <h3><Activity size={17} /> Transaction Intelligence</h3>

              <div className="twin-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search ID, type, merchant or decision..."
                />
              </div>

              {filteredTransactions.length ? (
                <div className="twin-transaction-list">
                  {filteredTransactions.map((tx, index) => (
                    <button
                      type="button"
                      key={tx.transaction_id || index}
                      className={`twin-transaction-card ${
                        selectedTransaction?.transaction_id === tx.transaction_id
                          ? "twin-transaction-active" : ""
                      }`}
                      onClick={() => setSelectedTransaction(tx)}
                    >
                      <div>
                        <strong>{tx.transaction_id || `TX-${index + 1}`}</strong>
                        <small>
                          {tx.transaction_type || "Transaction"} · {timestamp(tx.timestamp)}
                        </small>
                      </div>

                      <div className="twin-transaction-right">
                        <strong>{amount(tx.amount)}</strong>
                        <span className={`twin-decision ${String(
                          tx.decision || "UNKNOWN"
                        ).toLowerCase()}`}>
                          {tx.decision || "UNKNOWN"}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="twin-note">
                  {search
                    ? "No transactions match your search."
                    : "No transactions are linked to this node yet."}
                </p>
              )}
            </div>

            {selectedTransaction && (
              <div className="twin-transaction-detail">
                <div className="twin-detail-header">
                  <div>
                    <span className="twin-eyebrow">TRANSACTION RECORD</span>
                    <h3>Transaction Details</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTransaction(null)}
                    aria-label="Close transaction details"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="twin-info-row">
                  <span>Transaction ID</span>
                  <strong>{selectedTransaction.transaction_id || "N/A"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Simulated amount</span>
                  <strong>{amount(selectedTransaction.amount)}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Decision</span>
                  <strong>{selectedTransaction.decision || "UNKNOWN"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Transaction type</span>
                  <strong>{selectedTransaction.transaction_type || "N/A"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Sender account</span>
                  <strong>{selectedTransaction.sender_account_id || "N/A"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Bank ID</span>
                  <strong>{selectedTransaction.bank_id || "N/A"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Bank name</span>
                  <strong>
                    {selectedBank?.bank_name || selectedTransaction.bank_id || "N/A"}
                  </strong>
                </div>
                <div className="twin-info-row">
                  <span>Receiver merchant</span>
                  <strong>
                    {selectedTransaction.merchant ||
                      selectedTransaction.receiver_merchant_id || "N/A"}
                  </strong>
                </div>
                <div className="twin-info-row">
                  <span>Merchant ID</span>
                  <strong>{selectedTransaction.receiver_merchant_id || "N/A"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Fraud probability (model output)</span>
                  <strong>{probability(selectedTransaction.fraud_probability)}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Risk percentage</span>
                  <strong>{riskPercentage(selectedTransaction.risk_percentage)}</strong>
                </div>
                <div className="twin-info-row">
                  <span>AI model</span>
                  <strong>{selectedTransaction.model || "N/A"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Simulation</span>
                  <strong>{selectedTransaction.simulation ? "Yes" : "No"}</strong>
                </div>
                <div className="twin-info-row">
                  <span>Timestamp</span>
                  <strong>{timestamp(selectedTransaction.timestamp)}</strong>
                </div>

                <section className="twin-ai-explanation">
                  <div className="twin-ai-heading">
                    <div>
                      <span className="twin-eyebrow">
                        EXPLAINABLE ARTIFICIAL INTELLIGENCE
                      </span>
                      <h3>AI Decision Explanation</h3>
                    </div>
                    <span className="twin-ai-badge">SHAP</span>
                  </div>

                  {selectedTransaction.explanation ? (
                    <>
                      <p className="twin-ai-description">
                        These features contributed to the model's fraud score.
                      </p>

                      <div className="twin-ai-feature-list">
                        {(
                          selectedTransaction.explanation.top_features || []
                        ).map(feature => {
                          const features =
                            selectedTransaction.explanation.top_features || [];

                          const maxValue = Math.max(
                            ...features.map(item =>
                              Math.abs(Number(item.shap_value) || 0)
                            ),
                            0.000001
                          );

                          const width = Math.max(
                            3,
                            Math.min(
                              100,
                              Math.abs(Number(feature.shap_value) || 0) /
                                maxValue * 100
                            )
                          );

                          return (
                            <div
                              className="twin-ai-feature"
                              key={feature.feature}
                            >
                              <div className="twin-ai-feature-top">
                                <strong>{feature.label}</strong>
                                <span className={
                                  feature.direction === "increases"
                                    ? "twin-ai-positive"
                                    : feature.direction === "decreases"
                                    ? "twin-ai-negative"
                                    : ""
                                }>
                                  {Number(feature.shap_value) > 0 ? "+" : ""}
                                  {Number(feature.shap_value).toFixed(4)}
                                </span>
                              </div>

                              <div className="twin-ai-feature-track">
                                <div
                                  className={`twin-ai-feature-bar ${
                                    feature.direction === "increases"
                                      ? "increase" : "decrease"
                                  }`}
                                  style={{ width: `${width}%` }}
                                />
                              </div>

                              <small>{feature.effect}</small>
                            </div>
                          );
                        })}
                      </div>

                      <div className="twin-ai-summary">
                        <strong>Model explanation</strong>
                        {selectedTransaction.explanation.summary?.length ? (
                          <ul>
                            {selectedTransaction.explanation.summary.map(
                              (reason, index) => (
                                <li key={index}>{reason}</li>
                              )
                            )}
                          </ul>
                        ) : (
                          <p>No summary available.</p>
                        )}
                      </div>

                      <small className="twin-ai-method">
                        Explanation method: {selectedTransaction.explanation.method}
                      </small>
                    </>
                  ) : (
                    <p className="twin-note">
                      No saved SHAP explanation is available for this transaction.
                    </p>
                  )}
                </section>
              </div>
            )}
          </aside>
        </div>
      )}

      <div className="twin-bottom-grid">
        <section className="twin-panel">
          <h2>Network Configuration</h2>

          <div className="twin-info-row">
            <span><Activity size={16} /> Network status</span>
            <strong>{error ? "Disconnected" : "Connected"}</strong>
          </div>
          <div className="twin-info-row">
            <span><Database size={16} /> Data source</span>
            <strong>SQLite database</strong>
          </div>
          <div className="twin-info-row">
            <span><Server size={16} /> AI engine</span>
            <strong>XGBoost API</strong>
          </div>
          <div className="twin-info-row">
            <span><ShieldCheck size={16} /> Risk alerts</span>
            <strong>{alertCount}</strong>
          </div>
          <div className="twin-info-row">
            <span><Clock size={16} /> Last updated</span>
            <strong>
              {lastUpdated ? lastUpdated.toLocaleTimeString() : "Waiting..."}
            </strong>
          </div>
        </section>

        <section className="twin-panel">
          <h2><TrendingUp size={19} /> Network Analytics</h2>
          <p>Summary of saved virtual transaction activity.</p>

          <div className="twin-info-row">
            <span><Wallet size={16} /> Simulated transaction value</span>
            <strong>{amount(totalAmount)}</strong>
          </div>
          <div className="twin-info-row">
            <span><Building2 size={16} /> Virtual banks</span>
            <strong>{banks.length}</strong>
          </div>
          <div className="twin-info-row">
            <span><Users size={16} /> Virtual accounts</span>
            <strong>{accounts.length}</strong>
          </div>
          <div className="twin-info-row">
            <span><Store size={16} /> Merchants</span>
            <strong>{merchants.length}</strong>
          </div>

          <small className="twin-note">
            This is a simulated financial ecosystem. It is not connected
            to real banks or UPI payment infrastructure. Model scores
            are predictions, not verified real-world fraud probabilities.
          </small>
        </section>
      </div>
    </div>
  );
}
