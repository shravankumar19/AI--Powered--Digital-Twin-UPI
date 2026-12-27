import { useEffect, useState } from "react";
import {
  ShieldCheck, RefreshCw, Save, LockKeyhole,
  AlertTriangle, CheckCircle2, Info
} from "lucide-react";
import "./RiskRules.css";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");



const FEATURE_HELP = {
  step: "Transaction time step in the dataset.",
  amount: "The amount of money involved in the transaction.",
  oldbalanceOrg: "The sender's account balance before the transaction.",
  oldbalanceDest: "The receiver's account balance before the transaction.",
  type_CASH_IN: "Whether the transaction type is CASH_IN (1 = yes, 0 = no).",
  type_CASH_OUT: "Whether the transaction type is CASH_OUT (1 = yes, 0 = no).",
  type_DEBIT: "Whether the transaction type is DEBIT (1 = yes, 0 = no).",
  type_PAYMENT: "Whether the transaction type is PAYMENT (1 = yes, 0 = no).",
  type_TRANSFER: "Whether the transaction type is TRANSFER (1 = yes, 0 = no).",
};

function TreeNode({ node, isRoot = false, expandAll = false, searchTerm = "", pathNodeIds = [], pathEdges = {} }) {
  const matches = node.type === "split" &&
    node.feature.toLowerCase().includes(searchTerm.trim().toLowerCase());

  if (node.type === "leaf") {
    return (
      <div className={`xgb-leaf ${pathNodeIds.includes(node.nodeid) ? "xgb-path-active" : ""}`}>
        <div className="xgb-leaf-heading">
          <span className="xgb-node-id">LEAF · NODE {node.nodeid}</span>
          <span className="xgb-leaf-tag">FINAL NODE</span>
        </div>
        <strong>{Number(node.leaf_score).toFixed(6)}</strong>
        <small>Boosting contribution</small>
      </div>
    );
  }

  return (
    <details
      className={`xgb-node ${matches ? "xgb-node-match" : ""} ${pathNodeIds.includes(node.nodeid) ? "xgb-path-node" : ""}`}
      open={isRoot || expandAll || pathNodeIds?.includes(node.nodeid)}
    >
      <summary>
        <span className="xgb-node-id">NODE {node.nodeid}</span>
        <strong>{node.feature}</strong>
        <span className="xgb-condition">&lt; {node.condition}</span>
      </summary>

      <div className="xgb-feature-help">
        <span>What this checks:</span>
        {FEATURE_HELP[node.feature] || "Model feature used to split transactions."}
      </div>

      <div className="xgb-branches">
        {node.children.map((child) => {
          const branch = child.nodeid === node.yes ? "YES" : "NO";
          const isMissing = child.nodeid === node.missing;

          return (
            <div className={`xgb-branch ${pathEdges[node.nodeid] === child.nodeid ? "xgb-branch-active" : ""}`} key={child.nodeid}>
              <div className={`xgb-branch-label ${branch.toLowerCase()}`}>
                <span>{branch}</span>
                <small>
                  {branch === "YES"
                    ? `Feature < ${node.condition}`
                    : `Feature ≥ ${node.condition}`}
                </small>
                {isMissing && <em>Default for missing values</em>}
              </div>
              <TreeNode
                node={child}
                expandAll={expandAll}
                searchTerm={searchTerm}
                pathNodeIds={pathNodeIds}
                pathEdges={pathEdges}
              />
            </div>
          );
        })}
      </div>
    </details>
  );
}


function simulateTreePath(tree, values) {
  const pathNodeIds = [];
  const pathEdges = {};
  let node = tree;

  const numericValues = {
    step: Number(values.step),
    amount: Number(values.amount),
    oldbalanceOrg: Number(values.oldbalanceOrg),
    oldbalanceDest: Number(values.oldbalanceDest),
    type_CASH_IN: values.type === "CASH_IN" ? 1 : 0,
    type_CASH_OUT: values.type === "CASH_OUT" ? 1 : 0,
    type_DEBIT: values.type === "DEBIT" ? 1 : 0,
    type_PAYMENT: values.type === "PAYMENT" ? 1 : 0,
    type_TRANSFER: values.type === "TRANSFER" ? 1 : 0,
  };

  while (node && node.type === "split") {
    pathNodeIds.push(node.nodeid);

    const featureValue = numericValues[node.feature];
    if (!Number.isFinite(featureValue)) {
      throw new Error(`Unsupported model feature: ${node.feature}`);
    }

    const goesYes = featureValue < Number(node.condition);
    const targetId = goesYes ? node.yes : node.no;
    const child = node.children.find((item) => item.nodeid === targetId);

    if (!child) throw new Error("Could not find the next tree branch.");

    pathEdges[node.nodeid] = child.nodeid;
    node = child;
  }

  if (!node) throw new Error("The tree path ended unexpectedly.");

  pathNodeIds.push(node.nodeid);

  return {
    pathNodeIds,
    pathEdges,
    leaf: node,
    decisions: pathNodeIds.length - 1,
  };
}

function countTreeNodes(node) {
  if (!node) return { nodes: 0, leaves: 0, splits: 0 };
  if (node.type === "leaf") return { nodes: 1, leaves: 1, splits: 0 };

  const totals = node.children.reduce(
    (result, child) => {
      const count = countTreeNodes(child);
      return {
        nodes: result.nodes + count.nodes,
        leaves: result.leaves + count.leaves,
        splits: result.splits + count.splits,
      };
    },
    { nodes: 1, leaves: 0, splits: 0 }
  );

  return totals;
}

export default function RiskRules({ currentUser }) {
  const role = String(currentUser?.role || "").trim().toLowerCase();
  const isAdmin = role === "admin";

  const [rules, setRules] = useState(null);
  const [review, setReview] = useState("0.90");
  const [block, setBlock] = useState("0.95");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedTree, setSelectedTree] = useState(0);
  const [treeData, setTreeData] = useState(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState("");
  const [treeExpandAll, setTreeExpandAll] = useState(false);
  const [treeSearch, setTreeSearch] = useState("");
  const [simulationValues, setSimulationValues] = useState({
    step: "1",
    amount: "1000",
    oldbalanceOrg: "5000",
    oldbalanceDest: "2000",
    type: "PAYMENT",
  });
  const [simulationResult, setSimulationResult] = useState(null);
  const [fullModelResult, setFullModelResult] = useState(null);
  const [fullModelLoading, setFullModelLoading] = useState(false);
  const [fullModelError, setFullModelError] = useState("");





  const loadRules = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE}/risk-rules`, {
        credentials: "include"
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load risk rules.");
      }

      setRules(data);
      setReview(String(data.review_threshold));
      setBlock(String(data.block_threshold));
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  useEffect(() => {
    let active = true;

    const loadTree = async () => {
      setSimulationResult(null);
      setFullModelResult(null);
      setFullModelError("");
      setTreeData(null);
      setTreeLoading(true);
      setTreeError("");

      try {
        const response = await fetch(
          `${API_BASE}/risk-rules/trees/${selectedTree}`,
          { credentials: "include" }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Unable to load XGBoost tree.");
        }

        if (active) {
          setTreeData(data);
          setSelectedTree((current) => Math.min(current, Math.max(0, Number(data.total_trees || 1) - 1)));
        }
      } catch (err) {
        if (active) {
          setTreeData(null);
          setTreeError(err.message || "Unable to load model tree.");
        }
      } finally {
        if (active) setTreeLoading(false);
      }
    };

    loadTree();

    return () => {
      active = false;
    };
  }, [selectedTree]);

  const saveRules = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const reviewValue = Number(review);
    const blockValue = Number(block);

    if (
      !Number.isFinite(reviewValue) ||
      !Number.isFinite(blockValue) ||
      reviewValue <= 0 ||
      blockValue >= 1 ||
      reviewValue >= blockValue
    ) {
      setError("Enter valid thresholds between 0 and 1. REVIEW must be lower than BLOCK.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${API_BASE}/risk-rules`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          review_threshold: reviewValue,
          block_threshold: blockValue
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save risk rules.");
      }

      setRules(data);
      setReview(String(data.review_threshold));
      setBlock(String(data.block_threshold));
      setMessage("Risk rules saved. New thresholds are active for future predictions.");
    } catch (err) {
      setError(err.message || "Unable to save risk rules.");
    } finally {
      setSaving(false);
    }
  };

  const percentage = (value) => `${(Number(value) * 100).toFixed(1)}%`;

  if (loading) {
    return <div className="risk-page"><div className="risk-loading"><RefreshCw className="risk-spin" /> Loading risk rules...</div></div>;
  }

  return (
    <div className="risk-page">
      <div className="risk-header">
        <div>
          <div className="risk-eyebrow"><ShieldCheck size={15} /> MODEL GOVERNANCE</div>
          <h1>Risk Rules</h1>
          <p>Configure the decision thresholds used by the UPI fraud detection engine.</p>
        </div>
        <button className="risk-refresh" onClick={loadRules} disabled={saving}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && <div className="risk-alert risk-error"><AlertTriangle size={18} /> {error}</div>}
      {message && <div className="risk-alert risk-success"><CheckCircle2 size={18} /> {message}</div>}

      {rules && (
        <>
          <div className="risk-model-card">
            <div className="risk-model-icon"><ShieldCheck size={25} /></div>
            <div>
              <span>ACTIVE FRAUD DETECTION MODEL</span>
              <h2>XGBoost V1</h2>
              <p>Risk decisions are controlled by configurable probability thresholds.</p>
            </div>
            <div className="risk-live"><span /> Active</div>
          </div>

          <div className="risk-stats">
            <div className="risk-stat">
              <span>REVIEW THRESHOLD</span>
              <strong>{percentage(rules.review_threshold)}</strong>
              <small>Manual investigation band</small>
            </div>
            <div className="risk-stat">
              <span>BLOCK THRESHOLD</span>
              <strong>{percentage(rules.block_threshold)}</strong>
              <small>Automatic block band</small>
            </div>
            <div className="risk-stat">
              <span>CONFIGURATION</span>
              <strong>{isAdmin ? "Editable" : "Read only"}</strong>
              <small>{isAdmin ? "Administrator access" : "Fraud analyst access"}</small>
            </div>
          </div>

          <section className="risk-panel">
            <div className="risk-panel-heading">
              <div>
                <h2>Decision Threshold Configuration</h2>
                <p>Probability values must be greater than 0 and less than 1.</p>
              </div>
              {isAdmin ? <span className="risk-permission"><ShieldCheck size={14} /> Admin control</span> : <span className="risk-permission read-only"><LockKeyhole size={14} /> Read only</span>}
            </div>

            <form onSubmit={saveRules}>
              <div className="risk-fields">
                <label className="risk-field">
                  <span>Review threshold</span>
                  <div className="risk-input-wrap">
                    <input
                      type="number"
                      min="0.001"
                      max="0.999"
                      step="0.001"
                      value={review}
                      onChange={(e) => setReview(e.target.value)}
                      disabled={!isAdmin || saving}
                    />
                    <span>0–1</span>
                  </div>
                  <small>Transactions at or above this probability are marked REVIEW.</small>
                </label>

                <label className="risk-field">
                  <span>Block threshold</span>
                  <div className="risk-input-wrap">
                    <input
                      type="number"
                      min="0.001"
                      max="0.999"
                      step="0.001"
                      value={block}
                      onChange={(e) => setBlock(e.target.value)}
                      disabled={!isAdmin || saving}
                    />
                    <span>0–1</span>
                  </div>
                  <small>Transactions at or above this probability are marked BLOCK.</small>
                </label>
              </div>

              <div className="risk-decision-info">
                <Info size={17} />
                <span>REVIEW must always be lower than BLOCK. Changes affect future predictions; the trained model and its existing weights are not modified.</span>
              </div>

              {isAdmin && (
                <div className="risk-actions">
                  <button type="button" className="risk-reset" onClick={() => {
                    setReview(String(rules.review_threshold));
                    setBlock(String(rules.block_threshold));
                    setError("");
                    setMessage("");
                  }} disabled={saving}>Discard changes</button>
                  <button type="submit" className="risk-save" disabled={saving}>
                    <Save size={16} /> {saving ? "Saving..." : "Save risk rules"}
                  </button>
                </div>
              )}
            </form>
          </section>

          <section className="risk-panel">
            <h2>Transaction Decision Bands</h2>
            <p className="risk-subtitle">How the fraud probability determines the transaction decision.</p>
            <div className="risk-bands">
              <div className="risk-band approve">
                <span>APPROVE</span>
                <strong>Below {percentage(rules.review_threshold)}</strong>
                <small>Low-risk transaction</small>
              </div>
              <div className="risk-band review">
                <span>REVIEW</span>
                <strong>{percentage(rules.review_threshold)} to below {percentage(rules.block_threshold)}</strong>
                <small>Requires manual review</small>
              </div>
              <div className="risk-band block">
                <span>BLOCK</span>
                <strong>{percentage(rules.block_threshold)} and above</strong>
                <small>High-risk transaction</small>
              </div>
            </div>
          </section>


          <section className="risk-panel xgb-panel">
            <div className="risk-panel-heading">
              <div>
                <h2>Actual XGBoost Decision Tree</h2>
                <p>Explore the real split nodes and leaf values from the trained model.</p>
              </div>
              <span className="risk-permission">
                <ShieldCheck size={14} /> Trained model
              </span>
            </div>

            <div className="xgb-toolbar">
              <label htmlFor="xgb-tree-select">Select decision tree</label>
              <select
                id="xgb-tree-select"
                value={selectedTree}
                onChange={(event) => setSelectedTree(Number(event.target.value))}
              >
                {Array.from({ length: Number(treeData?.total_trees || 0) }, (_, index) => (
                  <option key={index} value={index}>
                    Tree {index + 1} of {treeData.total_trees}
                  </option>
                ))}
              </select>
            </div>

            <div className="xgb-explorer-controls">
              <label className="xgb-search">
                <span>Find a feature</span>
                <input
                  type="search"
                  value={treeSearch}
                  onChange={(event) => setTreeSearch(event.target.value)}
                  placeholder="e.g. amount, oldbalanceOrg..."
                />
              </label>
              <div className="xgb-expand-actions">
                <button type="button" onClick={() => setTreeExpandAll(true)}>
                  Expand all
                </button>
                <button type="button" onClick={() => setTreeExpandAll(false)}>
                  Collapse all
                </button>
              </div>
            </div>

            <div className="xgb-simulator">
              <div className="xgb-simulator-heading">
                <div>
                  <h3>Transaction Path Simulator</h3>
                  <p>Enter transaction details to trace their route through this actual tree.</p>
                </div>
                <span>Single-tree explanation</span>
              </div>

              <form
                className="xgb-simulator-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  try {
                    const result = simulateTreePath(treeData.tree, simulationValues);
                    setSimulationResult(result);
                  } catch (err) {
                    setSimulationResult({ error: err.message });
                  }
                }}
              >
                {[
                  ["step", "Transaction step"],
                  ["amount", "Transaction amount"],
                  ["oldbalanceOrg", "Sender balance before"],
                  ["oldbalanceDest", "Receiver balance before"],
                ].map(([key, label]) => (
                  <label key={key}>
                    <span>{label}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={simulationValues[key]}
                      onChange={(event) => {
                        setSimulationValues((old) => ({ ...old, [key]: event.target.value }));
                        setSimulationResult(null);
                      }}
                    />
                  </label>
                ))}

                <label>
                  <span>Transaction type</span>
                  <select
                    value={simulationValues.type}
                    onChange={(event) => {
                      setSimulationValues((old) => ({ ...old, type: event.target.value }));
                      setSimulationResult(null);
                    }}
                  >
                    {["CASH_IN", "CASH_OUT", "DEBIT", "PAYMENT", "TRANSFER"].map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </label>

                <button type="submit" disabled={!treeData || treeLoading}>
                  Simulate path through Tree {selectedTree + 1}
                </button>
              </form>

              {simulationResult?.error && (
                <div className="risk-alert risk-error">{simulationResult.error}</div>
              )}

              {simulationResult && !simulationResult.error && (
                <div className="xgb-simulation-result">
                  <strong>Path traced successfully</strong>
                  <span>{simulationResult.decisions} decision splits · Leaf node {simulationResult.leaf.nodeid}</span>
                  <div className="xgb-simulation-leaf">
                    <small>FINAL LEAF SCORE · TREE {selectedTree + 1}</small>
                    <strong>{Number(simulationResult.leaf.leaf_score).toFixed(6)}</strong>
                  </div>
                  <p>The highlighted route below shows how this tree evaluated the entered values. This leaf score is one tree's boosting contribution, not the final fraud probability.</p>
                </div>
              )}
            </div>

            <div className="xgb-simulator full-model-simulator">
              <div className="xgb-simulator-heading">
                <div>
                  <h3>Full Model Prediction Simulator</h3>
                  <p>Evaluate the transaction using the complete trained XGBoost ensemble.</p>
                </div>
                <span>Full-model prediction</span>
              </div>

              <p className="full-model-note">
                Uses the same transaction inputs above. This is a read-only simulation:
                it does not save transactions or create notifications or investigations.
              </p>

              <button
                type="button"
                disabled={fullModelLoading || !simulationValues.step.trim() || !simulationValues.amount.trim() || !simulationValues.oldbalanceOrg.trim() || !simulationValues.oldbalanceDest.trim() || [simulationValues.step, simulationValues.amount, simulationValues.oldbalanceOrg, simulationValues.oldbalanceDest].some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)}
                onClick={async () => {
                  setFullModelLoading(true);
                  setFullModelError("");
                  setFullModelResult(null);

                  try {
                    const response = await fetch(`${API_BASE}/risk-rules/simulate`, {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        step: Number(simulationValues.step),
                        amount: Number(simulationValues.amount),
                        oldbalance_org: Number(simulationValues.oldbalanceOrg),
                        oldbalance_dest: Number(simulationValues.oldbalanceDest),
                        transaction_type: simulationValues.type,
                        merchant: "UPI Twin Virtual Merchant",
                      }),
                    });

                    const data = await response.json();

                    if (!response.ok) {
                      throw new Error(data.detail || "Full-model prediction failed.");
                    }

                    setFullModelResult(data);
                  } catch (err) {
                    setFullModelError(err.message || "Unable to run full-model prediction.");
                  } finally {
                    setFullModelLoading(false);
                  }
                }}
              >
                {fullModelLoading ? "Running full model..." : "Run Full Model Prediction"}
              </button>

              {fullModelError && (
                <div className="risk-alert risk-error">
                  <AlertTriangle size={18} /> {fullModelError}
                </div>
              )}

              {fullModelResult && (
                <div className="xgb-simulation-result full-model-result">
                  <strong>Full-model prediction completed</strong>
                  <div className="full-model-decision">
                    <span>Decision</span>
                    <strong>{fullModelResult.decision}</strong>
                  </div>
                  <div className="full-model-metrics">
                    <div>
                      <small>FRAUD PROBABILITY</small>
                      <strong>{Number(fullModelResult.risk_percentage).toFixed(2)}%</strong>
                    </div>
                    <div>
                      <small>TREES USED</small>
                      <strong>{fullModelResult.trees_used}</strong>
                    </div>
                    <div>
                      <small>MODEL</small>
                      <strong>{fullModelResult.model}</strong>
                    </div>
                  </div>
                  <div className="full-model-thresholds">
                    <span>Review threshold: {(Number(fullModelResult.review_threshold) * 100).toFixed(1)}%</span>
                    <span>Block threshold: {(Number(fullModelResult.block_threshold) * 100).toFixed(1)}%</span>
                  </div>
                  <div className="full-model-explanation">
                    <strong>SHAP Feature Contributions</strong>
                    <p className="shap-subtitle">
                      How each feature influenced this model prediction.
                    </p>
                    {(fullModelResult.explanation?.top_features || []).map((item, index) => (
                      <div className="shap-feature" key={`${item.feature}-${index}`}>
                        <div className="shap-feature-top">
                          <div>
                            <strong>{item.label || item.feature}</strong>
                            <small>Input: {item.value ?? "Not available"}</small>
                          </div>
                          <span className={item.direction === "increases" ? "shap-risk-up" : "shap-risk-down"}>
                            {item.direction === "increases" ? "↑ Increases risk" : "↓ Decreases risk"}
                          </span>
                        </div>
                        <div className="shap-feature-bottom">
                          <span>SHAP contribution</span>
                          <strong>{Number(item.shap_value).toFixed(6)}</strong>
                        </div>
                        <div className="shap-bar-track">
                          <div
                            className={`shap-bar ${item.direction === "increases" ? "shap-bar-up" : "shap-bar-down"}`}
                            style={{
                              width: `${Math.max(2, Math.min(100, Math.abs(Number(item.shap_value)) * 10))}%`
                            }}
                          />
                        </div>
                        <small className="shap-effect">{item.effect}</small>
                      </div>
                    ))}
                    {!(fullModelResult.explanation?.top_features || []).length && (
                      <p>No feature contribution details were returned by the model.</p>
                    )}
                  </div>
                  <p>Read-only result from the complete model. No transaction was saved.</p>
                </div>
              )}
            </div>

            {treeLoading && (
              <div className="risk-loading">
                <RefreshCw className="risk-spin" /> Loading actual model tree...
              </div>
            )}

            {treeError && (
              <div className="risk-alert risk-error">
                <AlertTriangle size={18} /> {treeError}
              </div>
            )}

            {treeData && !treeLoading && (
              <>
                <div className="xgb-meta">
                  <span>Model: {treeData.model_name}</span>
                  <span>Total trees: {treeData.total_trees}</span>
                  <span>Features: {treeData.feature_count}</span>
                </div>

                <div className="xgb-tree-stats">
                  <div><strong>{countTreeNodes(treeData.tree).nodes}</strong><span>Total nodes</span></div>
                  <div><strong>{countTreeNodes(treeData.tree).splits}</strong><span>Decision splits</span></div>
                  <div><strong>{countTreeNodes(treeData.tree).leaves}</strong><span>Leaf nodes</span></div>
                </div>

                <div className="xgb-legend">
                  <span><b className="xgb-yes-dot" /> YES · condition is true</span>
                  <span><b className="xgb-no-dot" /> NO · condition is false</span>
                  <span><b className="xgb-leaf-dot" /> Leaf · model score</span>
                </div>

                <div className="xgb-tree-scroll">
                  <div className="xgb-tree-intro">
                    <strong>How to read this tree</strong>
                    <span>Start at NODE 0. Follow the YES or NO branch based on the transaction's feature value. Continue until you reach a leaf.</span>
                  </div>
                  <TreeNode
                    key={`${selectedTree}-${treeExpandAll ? "expanded" : "collapsed"}`}
                    node={treeData.tree}
                    isRoot
                    expandAll={treeExpandAll}
                    searchTerm={treeSearch}
                    pathNodeIds={simulationResult?.pathNodeIds || []}
                    pathEdges={simulationResult?.pathEdges || {}}
                  />
                </div>

                <div className="risk-decision-info xgb-note">
                  <Info size={17} />
                  <span>{treeData.note}</span>
                </div>
              </>
            )}
          </section>

          <div className="risk-footer">
            <span>Last updated: {rules.updated_at ? new Date(rules.updated_at).toLocaleString() : "Not available"}</span>
            <span>Model: XGBoost V1</span>
          </div>
        </>
      )}
    </div>
  );
}
