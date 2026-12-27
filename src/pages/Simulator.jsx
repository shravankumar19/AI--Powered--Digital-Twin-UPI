import { useState, useEffect, useRef } from "react";
import {
  Play, Square, RotateCcw, Users, Zap, Activity,
  ShieldAlert, Clock, Radio, CheckCircle2, AlertTriangle,
  ArrowUpRight, ArrowDownRight, Cpu, Sparkles, Gauge,
  Wallet, TrendingUp, CircleDot
} from "lucide-react";
import { simulateTransaction } from "../services/aiService";
import { useNotifications } from "../NotificationContext";
import "./Simulator.css";

const money = value =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const scenarios = {
  Normal: {
    title: "Normal payments",
    description: "Simulates everyday payment activity using ordinary transaction amounts and payment types.",
    tone: "normal",
    types: ["PAYMENT", "CASH_IN"],
    amount: () => Math.floor(500 + Math.random() * 50000)
  },
  Fraud: {
    title: "Fraud-heavy activity",
    description: "Introduces unusually large virtual transaction amounts to test how the AI model responds.",
    tone: "fraud",
    types: ["TRANSFER", "CASH_OUT"],
    amount: () => Math.floor(100000 + Math.random() * 900000)
  },
  Mixed: {
    title: "Mixed behaviour",
    description: "Combines different transaction types and amounts to explore varied payment behaviour.",
    tone: "mixed",
    types: ["PAYMENT", "TRANSFER", "CASH_OUT", "CASH_IN"],
    amount: () => Math.floor(500 + Math.random() * 50000)
  }
};

export default function Simulator() {
  const { addNotification } = useNotifications();

  const [users, setUsers] = useState(1000);
  const [tps, setTps] = useState(1);
  const [scenario, setScenario] = useState("Mixed");
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(0);
  const [fraud, setFraud] = useState(0);
  const [success, setSuccess] = useState(0);
  const [review, setReview] = useState(0);
  const [latest, setLatest] = useState(null);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);

  const inFlightRef = useRef(false);
  const offlineNotifiedRef = useRef(false);

  useEffect(() => {
    if (!running) return;

    let cancelled = false;

    const runSimulation = async () => {
      if (inFlightRef.current || cancelled) return;

      inFlightRef.current = true;
      setProcessing(true);

      const selected = scenarios[scenario];
      const type = selected.types[
        Math.floor(Math.random() * selected.types.length)
      ];
      const amount = selected.amount();

      try {
        const result = await simulateTransaction({
          amount,
          merchant: "UPI Twin Virtual Merchant",
          transaction_type: type,
          simulation_scenario: scenario.toUpperCase(),
          step: 400 + Math.floor(Math.random() * 100),
          oldbalance_org: amount + Math.floor(Math.random() * 1000000),
          oldbalance_dest: Math.floor(Math.random() * 100000)
        });

        if (cancelled) return;

        setTotal(prev => prev + 1);
        setLatest(result);
        setError("");
        offlineNotifiedRef.current = false;

        const decision = String(result.decision || "").toUpperCase();

        if (decision === "BLOCK") setFraud(prev => prev + 1);
        else if (decision === "REVIEW") setReview(prev => prev + 1);
        else setSuccess(prev => prev + 1);

        const entry = {
          id: result.transaction_id || `SIM-${Date.now()}`,
          amount: result.amount ?? amount,
          type: result.type || type,
          decision,
          risk: Number(result.risk_percentage || 0),
          time: new Date()
        };

        setActivity(prev => [entry, ...prev].slice(0, 7));

        // Backend already creates and persists BLOCK/REVIEW alerts.
        // Do not create another notification from the frontend.
      } catch (err) {
        if (cancelled) return;

        setError(err.message || "AI API connection failed.");
        setRunning(false);

        if (!offlineNotifiedRef.current) {
          offlineNotifiedRef.current = true;
          addNotification({
            title: "AI Simulation Connection Error",
            message: "The simulator could not reach FastAPI. Check whether the backend is running.",
            category: "system"
          });
        }
      } finally {
        inFlightRef.current = false;
        setProcessing(false);
      }
    };

    const timer = setInterval(runSimulation, 1000 / tps);
    runSimulation();

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [running, tps, scenario, addNotification]);

  const resetSimulation = () => {
    setRunning(false);
    setTotal(0);
    setFraud(0);
    setSuccess(0);
    setReview(0);
    setLatest(null);
    setActivity([]);
    setError("");
    offlineNotifiedRef.current = false;
  };

  const approvalRate = total ? Math.round((success / total) * 100) : 0;
  const risk = Number(latest?.risk_percentage || 0);
  const decision = String(latest?.decision || "AWAITING").toUpperCase();

  return (
    <main className="sim-page">
      <header className="sim-heading">
        <div>
          <div className="sim-eyebrow">
            <span className="sim-live-dot" />
            DT-UPI / DIGITAL TWIN LAB
          </div>
          <h1>UPI Simulation Engine</h1>
          <p>Explore virtual payment activity and observe how the AI model evaluates transaction risk.</p>
        </div>

        <div className={`sim-status ${running ? "is-running" : ""}`}>
          <span />
          {running ? "Simulation running" : "Engine on standby"}
        </div>
      </header>

      <section className="sim-hero">
        <div className="sim-hero-copy">
          <div className="sim-hero-label">
            <Sparkles size={15} /> LIVE PAYMENT INTELLIGENCE
          </div>
          <h2>Test payment behaviour.<br /><span>Understand AI decisions.</span></h2>
          <p>
            Generate virtual UPI transactions, send them to your FastAPI
            backend and inspect the prediction returned by your XGBoost model.
          </p>
          <div className="sim-hero-meta">
            <span><Cpu size={14} /> XGBoost prediction</span>
            <span><ShieldAlert size={14} /> Risk assessment</span>
            <span><Radio size={14} /> Live API processing</span>
          </div>
        </div>

        <div className={`sim-orbit ${running ? "orbit-active" : ""}`}>
          <div className="sim-orbit-ring ring-one" />
          <div className="sim-orbit-ring ring-two" />
          <div className="sim-orbit-core">
            <Activity size={39} />
          </div>
          <span className="sim-orbit-node node-one"><Zap size={15} /></span>
          <span className="sim-orbit-node node-two"><ShieldAlert size={15} /></span>
          <span className="sim-orbit-node node-three"><CircleDot size={15} /></span>
          <div className="sim-orbit-caption">
            <strong>{running ? "ANALYSING" : "READY"}</strong>
            <small>AI ENGINE</small>
          </div>
        </div>
      </section>

      <section className="sim-metrics">
        <article className="sim-metric-card">
          <div className="sim-metric-top"><span>Transactions analysed</span><Activity /></div>
          <strong>{total.toLocaleString("en-IN")}</strong>
          <small>Total successful API predictions</small>
          <div className="sim-metric-line blue-line" />
        </article>

        <article className="sim-metric-card">
          <div className="sim-metric-top"><span>Approved</span><CheckCircle2 /></div>
          <strong>{success.toLocaleString("en-IN")}</strong>
          <small>AI approval decisions</small>
          <div className="sim-metric-line green-line" />
        </article>

        <article className="sim-metric-card">
          <div className="sim-metric-top"><span>Blocked</span><ShieldAlert /></div>
          <strong>{fraud.toLocaleString("en-IN")}</strong>
          <small>AI block decisions</small>
          <div className="sim-metric-line red-line" />
        </article>

        <article className="sim-metric-card">
          <div className="sim-metric-top"><span>Manual review</span><AlertTriangle /></div>
          <strong>{review.toLocaleString("en-IN")}</strong>
          <small>Transactions requiring attention</small>
          <div className="sim-metric-line amber-line" />
        </article>
      </section>

      <section className="sim-main-grid">
        <article className="sim-panel sim-config-panel">
          <div className="sim-panel-heading">
            <div>
              <span className="sim-section-tag">01 / ENVIRONMENT</span>
              <h2>Simulation configuration</h2>
              <p>Choose how virtual transactions should be generated.</p>
            </div>
            <div className="sim-heading-icon"><Gauge size={21} /></div>
          </div>

          <div className="sim-field">
            <div className="sim-field-title">
              <label><Users size={16} /> Virtual participant pool</label>
              <span className="sim-field-value">{users.toLocaleString("en-IN")}</span>
            </div>
            <input
              type="range"
              min="100"
              max="10000"
              step="100"
              value={users}
              onChange={e => setUsers(Number(e.target.value))}
              disabled={running}
            />
            <div className="sim-range-labels"><span>100 participants</span><span>10,000 participants</span></div>
            <small>Reference pool size for the simulation environment. It does not create individual accounts.</small>
          </div>

          <div className="sim-field">
            <div className="sim-field-title">
              <label><Zap size={16} /> Request frequency</label>
              <span className="sim-field-value">{tps} req/sec</span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={tps}
              onChange={e => setTps(Number(e.target.value))}
              disabled={running}
            />
            <div className="sim-range-labels"><span>1 request/sec</span><span>5 requests/sec</span></div>
            <small>Maximum five API requests per second in this demo.</small>
          </div>

          <div className="sim-field">
            <label><ShieldAlert size={16} /> Behaviour scenario</label>
            <div className="sim-scenario-options">
              {Object.entries(scenarios).map(([key, item]) => (
                <button
                  type="button"
                  key={key}
                  disabled={running}
                  onClick={() => setScenario(key)}
                  className={`sim-scenario-option ${scenario === key ? "selected" : ""} ${item.tone}`}
                >
                  <span className="sim-scenario-check">
                    {scenario === key ? <CheckCircle2 size={17} /> : <CircleDot size={17} />}
                  </span>
                  <strong>{item.title}</strong>
                  <small>{key === "Normal" ? "Everyday activity" : key === "Fraud" ? "Unusually large amounts" : "Varied payment patterns"}</small>
                </button>
              ))}
            </div>
            <div className="sim-scenario-description">
              <Sparkles size={15} />
              <span>{scenarios[scenario].description}</span>
            </div>
          </div>

          <div className="sim-actions">
            {!running ? (
              <button
                className="sim-start-btn"
                onClick={() => {
                  setError("");
                  offlineNotifiedRef.current = false;
                  setRunning(true);
                }}
                disabled={processing}
              >
                <Play size={17} fill="currentColor" /> Start simulation
              </button>
            ) : (
              <button className="sim-stop-btn" onClick={() => setRunning(false)}>
                <Square size={16} fill="currentColor" /> Stop simulation
              </button>
            )}
            <button className="sim-reset-btn" onClick={resetSimulation}>
              <RotateCcw size={16} /> Reset
            </button>
          </div>

          <div className="sim-note">
            <AlertTriangle size={16} />
            <span>Research simulation only. No real UPI payments are initiated or transferred.</span>
          </div>

          {error && <div className="sim-error" role="alert"><ShieldAlert size={17} /> {error}</div>}
        </article>

        <div className="sim-right-column">
          <article className="sim-panel sim-prediction-panel">
            <div className="sim-panel-heading">
              <div>
                <span className="sim-section-tag">02 / MODEL OUTPUT</span>
                <h2>Latest AI prediction</h2>
                <p>Actual response received from FastAPI and XGBoost.</p>
              </div>
              <div className="sim-heading-icon"><Radio size={21} /></div>
            </div>

            <div className={`sim-prediction ${latest ? decision.toLowerCase() : "waiting"}`}>
              <div className={`sim-risk-ring ${latest ? "has-result" : ""}`}
                style={{ "--risk-angle": `${Math.min(100, Math.max(0, risk)) * 3.6}deg` }}>
                <div className="sim-risk-inner">
                  {latest ? (
                    <>
                      <strong>{risk.toFixed(1)}%</strong>
                      <small>RISK SCORE</small>
                    </>
                  ) : (
                    <Activity size={30} />
                  )}
                </div>
              </div>
              <div className="sim-prediction-copy">
                <span className="sim-result-label">{latest ? "MODEL DECISION" : "MODEL STATUS"}</span>
                <h3>{latest ? decision : "Awaiting prediction"}</h3>
                <p>
                  {latest
                    ? decision === "APPROVE"
                      ? "The model returned an approval decision for this transaction."
                      : decision === "BLOCK"
                      ? "The model classified this transaction for blocking."
                      : "The model flagged this transaction for manual review."
                    : "Start the simulation to send a virtual transaction for AI analysis."}
                </p>
              </div>
            </div>

            {latest && (
              <div className="sim-result-details">
                <div><span>Transaction amount</span><strong>{money(latest.amount)}</strong></div>
                <div><span>Transaction type</span><strong>{String(latest.type || "—").replaceAll("_", " ")}</strong></div>
                <div><span>Transaction ID</span><strong className="sim-id">{latest.transaction_id || "Unavailable"}</strong></div>
                <div><span>AI model</span><strong>{latest.model || "XGBoost"}</strong></div>
              </div>
            )}

            <div className="sim-engine-status">
              <span className={running ? "engine-dot active" : "engine-dot"} />
              <span>Prediction engine</span>
              <strong>{processing ? "Processing..." : running ? "Listening" : "Standby"}</strong>
            </div>
          </article>

          <article className="sim-panel sim-feed-panel">
            <div className="sim-panel-heading sim-feed-heading">
              <div>
                <span className="sim-section-tag">03 / LIVE ACTIVITY</span>
                <h2>Recent simulation feed</h2>
                <p>Latest transactions processed in this session.</p>
              </div>
              <span className="sim-feed-count">{activity.length} / 7</span>
            </div>

            {activity.length ? (
              <div className="sim-feed">
                {activity.map((item, index) => (
                  <div className="sim-feed-item" key={item.id + index}>
                    <span className={`sim-feed-icon ${item.decision.toLowerCase()}`}>
                      {item.decision === "BLOCK" ? <ShieldAlert size={16} /> :
                        item.decision === "REVIEW" ? <Clock size={16} /> :
                          <CheckCircle2 size={16} />}
                    </span>
                    <div className="sim-feed-info">
                      <strong>{item.type.replaceAll("_", " ")}</strong>
                      <small>{item.time.toLocaleTimeString("en-IN")}</small>
                    </div>
                    <div className="sim-feed-result">
                      <strong>{money(item.amount)}</strong>
                      <span className={item.decision.toLowerCase()}>{item.decision} · {item.risk.toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sim-feed-empty">
                <div><Activity size={25} /></div>
                <strong>Your activity feed is ready</strong>
                <p>Start the simulation. Each successful API prediction will appear here.</p>
              </div>
            )}
          </article>
        </div>
      </section>

      <section className="sim-summary-strip">
        <div><TrendingUp size={19} /><span>Approval rate</span><strong>{approvalRate}%</strong></div>
        <div><Wallet size={19} /><span>Participant pool</span><strong>{users.toLocaleString("en-IN")}</strong></div>
        <div><Clock size={19} /><span>Request rate</span><strong>{tps} / sec</strong></div>
        <div><Radio size={19} /><span>Current scenario</span><strong>{scenarios[scenario].title}</strong></div>
      </section>
    </main>
  );
}
