import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowRight, Building2, ChevronRight,
  CircleDot, Clock, Database, Filter, RefreshCw, Search,
  ShieldAlert, Store, Users, X, ZoomIn
} from "lucide-react";
import "./FraudNetworkExplorer.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

const number = value => Number(value || 0);
const money = value => "₹" + number(value).toLocaleString("en-IN", {
  maximumFractionDigits: 2
});
const normalized = value => String(value || "").toLowerCase().trim();

function decisionClass(value) {
  const decision = String(value || "").toUpperCase();
  return decision === "BLOCK" ? "block" :
    decision === "REVIEW" ? "review" : "approve";
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) :
    date.toLocaleString("en-IN");
}

export default function FraudNetworkExplorer() {
  const [network, setNetwork] = useState({
    banks: [], accounts: [], merchants: [], transactions: [], cases: []
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [minimumAmount, setMinimumAmount] = useState("");
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedConnection, setSelectedConnection] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  const fetchData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    try {
      const [networkResponse, transactionResponse, caseResponse] =
        await Promise.all([
          fetch(`${API}/network`, {
            credentials: "include",
            headers: { Accept: "application/json" }
          }),
          fetch(`${API}/transactions`, {
            credentials: "include",
            headers: { Accept: "application/json" }
          }),
          fetch(`${API}/investigations`, {
            credentials: "include",
            headers: { Accept: "application/json" }
          })
        ]);

      if (!networkResponse.ok || !transactionResponse.ok || !caseResponse.ok) {
        throw new Error(
          `API access failed. Network ${networkResponse.status}, transactions ${transactionResponse.status}, investigations ${caseResponse.status}.`
        );
      }

      const [graph, transactions, cases] = await Promise.all([
        networkResponse.json(),
        transactionResponse.json(),
        caseResponse.json()
      ]);

      if (
        !Array.isArray(graph.banks) ||
        !Array.isArray(graph.accounts) ||
        !Array.isArray(graph.merchants) ||
        !Array.isArray(transactions) ||
        !Array.isArray(cases)
      ) {
        throw new Error("The backend returned an unexpected network data format.");
      }

      setNetwork({
        banks: graph.banks,
        accounts: graph.accounts,
        merchants: graph.merchants,
        transactions,
        cases
      });
      setLastUpdated(new Date());
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load network intelligence.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const timer = setInterval(() => fetchData(), 30000);
    return () => clearInterval(timer);
  }, [fetchData]);

  const { banks, accounts, merchants, transactions, cases } = network;

  const caseMap = useMemo(
    () => new Map(cases.map(item => [item.transaction_id, item])),
    [cases]
  );

  const filteredTransactions = useMemo(() => {
    const query = normalized(search);
    const min = minimumAmount === "" ? null : Number(minimumAmount);

    return transactions.filter(tx => {
      const matchesDecision = decision === "ALL" ||
        String(tx.decision).toUpperCase() === decision;
      const matchesType = type === "ALL" ||
        String(tx.transaction_type || "").toUpperCase() === type;
      const matchesAmount = min === null || number(tx.amount) >= min;

      const matchesSearch = !query || [
        tx.transaction_id, tx.sender_account_id, tx.receiver_merchant_id,
        tx.bank_id, tx.merchant, tx.transaction_type, tx.decision
      ].some(value => normalized(value).includes(query));

      return matchesDecision && matchesType &&
        matchesAmount && matchesSearch;
    });
  }, [transactions, decision, type, minimumAmount, search]);

  const summary = useMemo(() => {
    const counts = { APPROVE: 0, REVIEW: 0, BLOCK: 0 };
    let highRiskAccounts = new Set();

    filteredTransactions.forEach(tx => {
      const d = String(tx.decision || "").toUpperCase();
      if (counts[d] !== undefined) counts[d]++;
      if (d === "BLOCK" || d === "REVIEW") {
        if (tx.sender_account_id) highRiskAccounts.add(tx.sender_account_id);
      }
    });

    return {
      approve: counts.APPROVE,
      review: counts.REVIEW,
      block: counts.BLOCK,
      flaggedAccounts: highRiskAccounts.size,
      volume: filteredTransactions.reduce((sum, tx) => sum + number(tx.amount), 0)
    };
  }, [filteredTransactions]);

  const connectionGroups = useMemo(() => {
    const groups = new Map();

    filteredTransactions.forEach(tx => {
      if (!tx.sender_account_id || !tx.receiver_merchant_id) return;
      const key = `${tx.sender_account_id}::${tx.receiver_merchant_id}`;

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          accountId: tx.sender_account_id,
          merchantId: tx.receiver_merchant_id,
          transactions: [],
          approve: 0,
          review: 0,
          block: 0,
          amount: 0
        });
      }

      const group = groups.get(key);
      group.transactions.push(tx);
      group.amount += number(tx.amount);

      const d = String(tx.decision || "").toUpperCase();
      if (d === "APPROVE") group.approve++;
      if (d === "REVIEW") group.review++;
      if (d === "BLOCK") group.block++;
    });

    return [...groups.values()].sort(
      (a, b) => b.transactions.length - a.transactions.length
    );
  }, [filteredTransactions]);

  // V5: stable, merchant-specific lanes for every real relationship.
  const connectionFanout = useMemo(() => {
    const byMerchant = new Map();

    connectionGroups.forEach(group => {
      if (!byMerchant.has(group.merchantId)) {
        byMerchant.set(group.merchantId, []);
      }
      byMerchant.get(group.merchantId).push(group);
    });

    const lanes = new Map();

    const accountOrder = new Map(
      [...accounts]
        .sort((a, b) =>
          String(a.account_id).localeCompare(String(b.account_id))
        )
        .map((item, index) => [item.account_id, index])
    );

    byMerchant.forEach(groups => {
      const sorted = [...groups].sort((a, b) => {
        const ai = accountOrder.get(a.accountId) ?? 0;
        const bi = accountOrder.get(b.accountId) ?? 0;

        const columnDifference = (ai % 6) - (bi % 6);
        if (columnDifference !== 0) return columnDifference;

        return Math.floor(ai / 6) - Math.floor(bi / 6);
      });

      sorted.forEach((group, index) => {
        lanes.set(group.key, { index, count: sorted.length });
      });
    });

    return lanes;
  }, [connectionGroups]);

  const accountMap = useMemo(
    () => new Map(accounts.map(item => [item.account_id, item])),
    [accounts]
  );
  const bankMap = useMemo(
    () => new Map(banks.map(item => [item.bank_id, item])),
    [banks]
  );
  const merchantMap = useMemo(
    () => new Map(merchants.map(item => [item.merchant_id, item])),
    [merchants]
  );

  const selectedTransactions = useMemo(() => {
    if (selectedConnection) {
      return selectedConnection.transactions;
    }
    if (!selectedNode) return [];

    return filteredTransactions.filter(tx => {
      if (selectedNode.kind === "bank") return tx.bank_id === selectedNode.id;
      if (selectedNode.kind === "account") return tx.sender_account_id === selectedNode.id;
      if (selectedNode.kind === "merchant") return tx.receiver_merchant_id === selectedNode.id;
      return false;
    });
  }, [selectedConnection, selectedNode, filteredTransactions]);

  const selectedCases = useMemo(
    () => selectedTransactions
      .map(tx => ({ transaction: tx, investigation: caseMap.get(tx.transaction_id) }))
      .filter(item => item.investigation),
    [selectedTransactions, caseMap]
  );

  const clearSelection = () => {
    setSelectedNode(null);
    setSelectedConnection(null);
    setSelectedTransaction(null);
  };

  const openCase = caseItem => {
    if (!caseItem?.case_id) return;
    window.dispatchEvent(new CustomEvent("dtupi:navigate", {
      detail: { page: "Investigations", caseId: caseItem.case_id }
    }));
  };

  const types = useMemo(
    () => [...new Set(transactions.map(tx => tx.transaction_type).filter(Boolean))].sort(),
    [transactions]
  );

  const bankPositions = useMemo(() => {
    const sorted = [...banks].sort((a, b) =>
      String(a.bank_id).localeCompare(String(b.bank_id))
    );
    return new Map(sorted.map((item, i) => [
      item.bank_id, { x: 800 + (i - (sorted.length - 1) / 2) * 400, y: 85 }
    ]));
  }, [banks]);

  const accountPositions = useMemo(() => {
    const sorted = [...accounts].sort((a, b) =>
      String(a.account_id).localeCompare(String(b.account_id))
    );
    return new Map(sorted.map((item, i) => [
      item.account_id, {
        x: 150 + (i % 6) * 260,
        y: 245 + Math.floor(i / 6) * 95,
        index: i
      }
    ]));
  }, [accounts]);

  const merchantPositions = useMemo(() => {
    const sorted = [...merchants].sort((a, b) =>
      String(a.merchant_id).localeCompare(String(b.merchant_id))
    );
    return new Map(sorted.map((item, i) => [
      item.merchant_id, {
        x: 200 + (i % 5) * 300,
        y: 830 + Math.floor(i / 5) * 110,
        index: i
      }
    ]));
  }, [merchants]);

  const visibleConnections = useMemo(() => {
    if (selectedNode?.kind === "bank") {
      const allowed = new Set(
        filteredTransactions
          .filter(tx => tx.bank_id === selectedNode.id)
          .map(tx => `${tx.sender_account_id}::${tx.receiver_merchant_id}`)
      );
      return connectionGroups.filter(group => allowed.has(group.key));
    }

    if (selectedNode?.kind === "account") {
      return connectionGroups.filter(group => group.accountId === selectedNode.id);
    }

    if (selectedNode?.kind === "merchant") {
      return connectionGroups.filter(group => group.merchantId === selectedNode.id);
    }

    // Show every real account-to-merchant relationship by default.
    return connectionGroups;
  }, [connectionGroups, filteredTransactions, selectedNode]);

  const selectNode = (kind, id) => {
    setSelectedNode({ kind, id });
    setSelectedConnection(null);
    setSelectedTransaction(null);
  };

  const chooseConnection = group => {
    setSelectedConnection(group);
    setSelectedNode(null);
    setSelectedTransaction(null);
  };

  const selectedTitle = selectedConnection
    ? `${selectedConnection.accountId} → ${selectedConnection.merchantId}`
    : selectedNode?.kind === "bank"
      ? bankMap.get(selectedNode.id)?.bank_name || selectedNode.id
      : selectedNode?.kind === "account"
        ? accountMap.get(selectedNode.id)?.user_name || selectedNode.id
        : selectedNode?.kind === "merchant"
          ? merchantMap.get(selectedNode.id)?.merchant_name || selectedNode.id
          : "Network intelligence";

  return (
    <main className="fnx-page">
      <header className="fnx-header">
        <div>
          <div className="fnx-eyebrow"><Activity size={14}/> FRAUD INTELLIGENCE / NETWORK ANALYSIS</div>
          <h1>Fraud Network Explorer</h1>
          <p>Investigate connected UPI accounts, merchants, banks and recorded transaction risk decisions.</p>
          <div className="fnx-source"><span/> Connected to DT-UPI transaction, network and investigation records</div>
        </div>
        <button className="fnx-refresh" onClick={() => fetchData(true)} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "fnx-spin" : ""}/>
          {refreshing ? "Refreshing…" : "Refresh network"}
        </button>
      </header>

      {error && <div className="fnx-error"><AlertTriangle size={17}/>{error}</div>}

      <section className="fnx-metrics">
        <article><span className="fnx-metric-icon purple"><Building2/></span><div><small>VIRTUAL BANKS</small><strong>{loading ? "—" : banks.length}</strong><span>Registered network entities</span></div></article>
        <article><span className="fnx-metric-icon blue"><Users/></span><div><small>VIRTUAL ACCOUNTS</small><strong>{loading ? "—" : accounts.length}</strong><span>Connected sender accounts</span></div></article>
        <article><span className="fnx-metric-icon green"><Store/></span><div><small>MERCHANT NODES</small><strong>{loading ? "—" : merchants.length}</strong><span>Registered receivers</span></div></article>
        <article><span className="fnx-metric-icon violet"><Database/></span><div><small>TRANSACTION EVENTS</small><strong>{loading ? "—" : filteredTransactions.length.toLocaleString("en-IN")}</strong><span>Matching current filters</span></div></article>
      </section>

      <section className="fnx-risk-strip">
        <div><span className="fnx-dot approve"/> APPROVE <strong>{summary.approve.toLocaleString("en-IN")}</strong></div>
        <div><span className="fnx-dot review"/> REVIEW <strong>{summary.review.toLocaleString("en-IN")}</strong></div>
        <div><span className="fnx-dot block"/> BLOCK <strong>{summary.block.toLocaleString("en-IN")}</strong></div>
        <div><ShieldAlert size={17}/> Flagged sender accounts <strong>{summary.flaggedAccounts}</strong></div>
        <div><Activity size={17}/> Filtered transaction value <strong>{money(summary.volume)}</strong></div>
      </section>

      <section className="fnx-workspace">
        <div className="fnx-graph-panel">
          <div className="fnx-panel-heading">
            <div><span className="fnx-kicker">CONNECTED ENTITY MAP</span><h2>Transaction network topology</h2><p>Choose a node or connection to inspect its recorded relationships.</p></div>
            <span className="fnx-live-label"><i/> DATABASE VIEW</span>
          </div>

          <div className="fnx-toolbar">
            <label className="fnx-search"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search transaction, account, bank or merchant"/></label>
            <label><Filter size={14}/><select value={decision} onChange={e => setDecision(e.target.value)}><option value="ALL">All decisions</option><option value="APPROVE">Approve</option><option value="REVIEW">Review</option><option value="BLOCK">Block</option></select></label>
            <label><select value={type} onChange={e => setType(e.target.value)}><option value="ALL">All types</option>{types.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
            <label className="fnx-min-amount">Min ₹<input type="number" min="0" value={minimumAmount} onChange={e => setMinimumAmount(e.target.value)} placeholder="Amount"/></label>
            <button className="fnx-clear" onClick={() => {setSearch("");setDecision("ALL");setType("ALL");setMinimumAmount("");clearSelection();}}>Reset</button>
          </div>

          <div className="fnx-graph-wrap">
            <svg className="fnx-graph" viewBox="0 0 1600 1050" role="img" aria-label="Connected virtual banks, sender accounts and merchant nodes">
              <defs>
                <pattern id="fnx-grid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#ded8eb"/></pattern>
              </defs>
              <rect width="1600" height="1050" fill="url(#fnx-grid)"/>
              <text x="22" y="28" className="fnx-layer-label">BANK LAYER</text>
              <text x="22" y="215" className="fnx-layer-label">ACCOUNT LAYER</text>
              <text x="22" y="785" className="fnx-layer-label">MERCHANT LAYER</text>

              {visibleConnections.map(group => {
                const a = accountPositions.get(group.accountId);
                const m = merchantPositions.get(group.merchantId);
                if (!a || !m) return null;
                const risk = group.block ? "block" : group.review ? "review" : "approve";
                const active = selectedConnection?.key === group.key;
                const highlighted = active || Boolean(selectedNode);
                const opacity = highlighted ? 1 : selectedConnection ? 0.08 : 0.34;
                const width = highlighted ? 3.2 : Math.min(2.4, 0.85 + Math.log2(group.transactions.length + 1) * 0.3);
                const fanout = connectionFanout.get(group.key) || { index: 0, count: 1 };
                const laneSpacing = Math.min(18, 160 / Math.max(fanout.count - 1, 1));
                const targetX = m.x + (fanout.index - (fanout.count - 1) / 2) * laneSpacing;
                const dx = targetX - a.x;
                const bend = (((a.index * 7 + m.index * 11) % 7) - 3) * 16;
                const controlOneY = a.y + 150 + bend;
                const controlTwoY = m.y - 150 + bend;
                return <g key={group.key} className="fnx-edge" onClick={() => chooseConnection(group)} role="button" tabIndex="0" aria-label={`${group.accountId} to ${group.merchantId}, ${group.transactions.length} transactions`} onKeyDown={e => {if(e.key === "Enter" || e.key === " ") chooseConnection(group);}}>
                  <title>{`${group.accountId} → ${group.merchantId} · ${group.transactions.length} transactions · ${group.block} BLOCK · ${group.review} REVIEW`}</title>
                  <path d={`M ${a.x} ${a.y+21} C ${a.x + dx * 0.16} ${controlOneY}, ${targetX - dx * 0.16} ${controlTwoY}, ${targetX} ${m.y-22}`} className={`fnx-edge-path ${risk} ${highlighted ? "is-highlighted" : ""}`} strokeWidth={width} opacity={opacity}/>
                  <path d={`M ${a.x} ${a.y+21} C ${a.x + dx * 0.16} ${controlOneY}, ${targetX - dx * 0.16} ${controlTwoY}, ${targetX} ${m.y-22}`} className={`fnx-particle-path ${risk}`} pathLength="100" style={{ animationDelay: `${-((a.index * 7 + m.index * 3) % 12) * 0.18}s` }}/>
                  {active && <circle cx={(a.x+m.x)/2} cy={(controlOneY+controlTwoY)/2} r="7" className="fnx-edge-highlight"/>}
                </g>;
              })}

              {accounts.map(item => {
                const p = accountPositions.get(item.account_id);
                const active = selectedNode?.kind === "account" && selectedNode.id === item.account_id;
                const linked = visibleConnections.some(group => group.accountId === item.account_id);
                return <g key={item.account_id} className={`fnx-node account ${active ? "selected" : ""} ${selectedNode && !linked ? "dimmed" : ""}`} transform={`translate(${p.x},${p.y})`} onClick={() => selectNode("account",item.account_id)} role="button" tabIndex="0" onKeyDown={e => {if(e.key === "Enter") selectNode("account",item.account_id);}}>
                  <circle r="20"/><text y="35">{item.account_id}</text>
                </g>;
              })}

              {banks.map(item => {
                const p = bankPositions.get(item.bank_id);
                const active = selectedNode?.kind === "bank" && selectedNode.id === item.bank_id;
                return <g key={item.bank_id} className={`fnx-node bank ${active ? "selected" : ""}`} transform={`translate(${p.x},${p.y})`} onClick={() => selectNode("bank",item.bank_id)} role="button" tabIndex="0" onKeyDown={e => {if(e.key === "Enter") selectNode("bank",item.bank_id);}}>
                  <rect x="-77" y="-24" width="154" height="48" rx="12"/><text y="4">{item.bank_name || item.bank_id}</text><text y="17" className="fnx-node-sub">{item.bank_id}</text>
                </g>;
              })}

              {merchants.map(item => {
                const p = merchantPositions.get(item.merchant_id);
                const active = selectedNode?.kind === "merchant" && selectedNode.id === item.merchant_id;
                const linked = visibleConnections.some(group => group.merchantId === item.merchant_id);
                return <g key={item.merchant_id} className={`fnx-node merchant ${active ? "selected" : ""} ${!linked ? "dimmed" : ""}`} transform={`translate(${p.x},${p.y})`} onClick={() => selectNode("merchant",item.merchant_id)} role="button" tabIndex="0" onKeyDown={e => {if(e.key === "Enter") selectNode("merchant",item.merchant_id);}}>
                  <rect x="-90" y="-21" width="180" height="42" rx="11"/><text y="4">{item.merchant_id}</text>
                </g>;
              })}
              {visibleConnections.length === 0 && <text x="800" y="510" textAnchor="middle" className="fnx-empty-graph">{selectedNode ? "No network connections match these filters." : "Select a bank, account or merchant to explore its connections."}</text>}
            </svg>
          </div>

          <div className="fnx-legend">
            <span><i className="bank-key"/> Bank</span><span><i className="account-key"/> Account</span><span><i className="merchant-key"/> Merchant</span><span><i className="approve-key"/> Approve path</span><span><i className="review-key"/> Review path</span><span><i className="block-key"/> Block path</span>
          </div>
          <div className="fnx-graph-foot"><span><ZoomIn size={14}/> Connections are grouped by sender account and receiver merchant.</span><span>{visibleConnections.length.toLocaleString("en-IN")} visible connections</span></div>
        </div>

        <aside className="fnx-detail">
          <div className="fnx-detail-heading"><div><span className="fnx-kicker">ENTITY INTELLIGENCE</span><h2>{selectedTitle}</h2></div>{(selectedNode || selectedConnection) && <button onClick={clearSelection} aria-label="Clear selection"><X size={16}/></button>}</div>
          {!selectedNode && !selectedConnection ? (
            <div className="fnx-detail-empty"><CircleDot size={30}/><strong>Select a network entity</strong><p>Choose a bank, account, merchant or connecting line to inspect its recorded activity and investigation evidence.</p></div>
          ) : (
            <>
              <div className="fnx-detail-summary"><span>FILTERED TRANSACTIONS</span><strong>{selectedTransactions.length.toLocaleString("en-IN")}</strong><small>Within the current filters</small></div>
              <div className="fnx-detail-grid">
                <div><small>BLOCK</small><strong>{selectedTransactions.filter(tx => tx.decision === "BLOCK").length}</strong></div>
                <div><small>REVIEW</small><strong>{selectedTransactions.filter(tx => tx.decision === "REVIEW").length}</strong></div>
                <div><small>TOTAL VALUE</small><strong>{money(selectedTransactions.reduce((sum,tx)=>sum+number(tx.amount),0))}</strong></div>
                <div><small>LINKED CASES</small><strong>{selectedCases.length}</strong></div>
              </div>
              <div className="fnx-detail-section"><h3>Recorded transactions</h3>
                <div className="fnx-mini-list">
                  {selectedTransactions.slice(0,12).map(tx => (
                    <button key={tx.transaction_id} className={`fnx-mini-row ${selectedTransaction?.transaction_id === tx.transaction_id ? "active" : ""}`} onClick={() => setSelectedTransaction(tx)}>
                      <span><strong>{tx.transaction_id}</strong><small>{tx.transaction_type || "Unknown type"} · {formatDate(tx.timestamp)}</small></span>
                      <span className={`fnx-decision ${decisionClass(tx.decision)}`}>{tx.decision}</span>
                    </button>
                  ))}
                  {selectedTransactions.length === 0 && <p className="fnx-no-data">No transactions match this selection and filter.</p>}
                </div>
              </div>
              {selectedTransaction && (
                <div className="fnx-detail-section fnx-tx-detail">
                  <h3>Transaction evidence</h3>
                  <p><span>Transaction ID</span><strong>{selectedTransaction.transaction_id}</strong></p>
                  <p><span>Amount</span><strong>{money(selectedTransaction.amount)}</strong></p>
                  <p><span>Risk score</span><strong>{selectedTransaction.risk_percentage ?? "Not provided"}{selectedTransaction.risk_percentage == null ? "" : "%"}</strong></p>
                  <p><span>Model</span><strong>{selectedTransaction.model || "Not recorded"}</strong></p>
                  <p><span>Bank</span><strong>{selectedTransaction.bank_id || "Not recorded"}</strong></p>
                  <p><span>Sender</span><strong>{selectedTransaction.sender_account_id || "Not recorded"}</strong></p>
                  <p><span>Receiver</span><strong>{selectedTransaction.receiver_merchant_id || "Not recorded"}</strong></p>
                  <p><span>Recorded</span><strong>{formatDate(selectedTransaction.timestamp)}</strong></p>
                  {caseMap.get(selectedTransaction.transaction_id) && <button className="fnx-case-button" onClick={() => openCase(caseMap.get(selectedTransaction.transaction_id))}>Open investigation case <ArrowRight size={15}/></button>}
                </div>
              )}
              <div className="fnx-detail-section"><h3>Linked investigation cases</h3>
                {selectedCases.slice(0,8).map(({transaction,investigation}) => (
                  <button className="fnx-case-row" key={investigation.case_id} onClick={() => openCase(investigation)}>
                    <span><strong>Case #{investigation.case_id}</strong><small>{transaction.transaction_id} · {investigation.status}</small></span><ChevronRight size={15}/>
                  </button>
                ))}
                {selectedCases.length === 0 && <p className="fnx-no-data">No linked investigation cases in this selection.</p>}
              </div>
            </>
          )}
        </aside>
      </section>

      <footer className="fnx-footer"><Clock size={14}/> {lastUpdated ? `Last refreshed ${lastUpdated.toLocaleTimeString("en-IN")}` : "Waiting for network data"} · Updates every 30 seconds. Model decisions are risk assessments, not proof of fraud.</footer>
    </main>
  );
}
