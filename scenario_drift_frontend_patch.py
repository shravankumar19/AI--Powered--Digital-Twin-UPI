from pathlib import Path
from datetime import datetime
import shutil
import subprocess
import sys

root = Path.cwd()
jsx = root / "src/pages/DriftMonitor.jsx"
css = root / "src/pages/DriftMonitor.css"

if not jsx.exists() or not css.exists():
    raise SystemExit("ERROR: Drift Monitor files not found.")

source = jsx.read_text()
styles = css.read_text()

required = [
    'const [selectedRun, setSelectedRun] = useState(null);',
    '  const runAnalysis = async () => {',
    '      <section className="drift-panel drift-method-panel">',
    '      <section className="drift-panel drift-history-panel">',
]
for marker in required:
    if source.count(marker) != 1:
        raise SystemExit(f"STOP: Expected exactly one JSX marker: {marker}")

if "scenario-drift-panel" in source or "scenario_drift_frontend_patch" in source:
    raise SystemExit("STOP: Scenario frontend patch appears to be already applied.")

stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
for path in (jsx, css):
    backup = path.with_name(path.name + f".before_scenario_drift_{stamp}.bak")
    shutil.copy2(path, backup)
    print("BACKUP:", backup)

source = source.replace(
    '  const [selectedRun, setSelectedRun] = useState(null);',
    '''  const [selectedRun, setSelectedRun] = useState(null);

  const [scenarioAnalysis, setScenarioAnalysis] = useState(null);
  const [scenarioHistory, setScenarioHistory] = useState([]);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioHistoryLoading, setScenarioHistoryLoading] = useState(true);
  const [scenarioError, setScenarioError] = useState("");
  const [scenarioHistoryError, setScenarioHistoryError] = useState("");''',
    1
)

source = source.replace(
    '''  useEffect(() => {
    loadHistory();
  }, [loadHistory]);''',
    '''  const loadScenarioHistory = useCallback(async () => {
    setScenarioHistoryLoading(true);
    setScenarioHistoryError("");

    try {
      const data = await apiRequest(
        "/drift-monitor/scenario-history?limit=20"
      );
      setScenarioHistory(data.runs || []);
    } catch (err) {
      setScenarioHistoryError(err.message);
    } finally {
      setScenarioHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    loadScenarioHistory();
  }, [loadHistory, loadScenarioHistory]);''',
    1
)

source = source.replace(
    '''  const metrics = analysis?.metrics;''',
    '''  const runScenarioAnalysis = async () => {
    if (scenarioLoading) return;

    setScenarioLoading(true);
    setScenarioError("");

    try {
      const data = await apiRequest(
        "/drift-monitor/scenario-analysis",
        { method: "POST" }
      );

      setScenarioAnalysis(data.analysis);
      await loadScenarioHistory();
    } catch (err) {
      setScenarioError(err.message);
    } finally {
      setScenarioLoading(false);
    }
  };

  const metrics = analysis?.metrics;''',
    1
)

section = r'''
      <section className="drift-panel scenario-drift-panel">
        <div className="drift-panel-heading">
          <div>
            <span>SIMULATION SCENARIO INTELLIGENCE</span>
            <h2>Scenario-wise distribution comparison</h2>
            <p>
              Compare NORMAL, FRAUD and MIXED simulation categories using
              pairwise PSI and two-sample KS tests.
            </p>
          </div>
          <div className="drift-heading-icon">
            <Activity size={21} />
          </div>
        </div>

        <div className="scenario-drift-intro">
          <div>
            <strong>Separate from chronological drift</strong>
            <span>
              This analysis compares labelled simulation categories.
              Historical UNSPECIFIED transactions are excluded.
            </span>
          </div>
          <button
            className="drift-run-btn scenario-drift-run-btn"
            onClick={runScenarioAnalysis}
            disabled={scenarioLoading}
          >
            {scenarioLoading
              ? <><RefreshCw size={17} className="drift-spin" /> Comparing scenarios...</>
              : <><BarChart3 size={17} /> Run scenario comparison <ArrowRight size={16} /></>}
          </button>
        </div>

        {scenarioError && (
          <div className="drift-error">
            <AlertTriangle size={17} />
            <span>{scenarioError}</span>
          </div>
        )}

        {scenarioAnalysis && (
          <div className="drift-success">
            <CheckCircle2 size={17} />
            Scenario comparison completed and saved.
            Run #{scenarioAnalysis.id}
          </div>
        )}

        {scenarioAnalysis?.metrics && (
          <>
            <div className="scenario-drift-count-grid">
              {["NORMAL", "FRAUD", "MIXED"].map((name) => (
                <div className="scenario-drift-count" key={name}>
                  <span>{name} SCENARIO</span>
                  <strong>
                    {scenarioAnalysis.metrics.scenario_counts?.[name] ?? 0}
                  </strong>
                  <small>transactions</small>
                </div>
              ))}
              <div className="scenario-drift-count excluded">
                <span>COMPARISONS</span>
                <strong>
                  {scenarioAnalysis.metrics.completed_comparisons ?? 0}/
                  {scenarioAnalysis.metrics.total_comparisons ?? 3}
                </strong>
                <small>completed pairs</small>
              </div>
            </div>

            <div className="scenario-drift-pair-grid">
              {(scenarioAnalysis.results?.comparisons || []).map((pair) => (
                <article
                  className="scenario-drift-pair"
                  key={`${pair.reference_scenario}-${pair.comparison_scenario}`}
                >
                  <div className="scenario-drift-pair-heading">
                    <div>
                      <span>REFERENCE → COMPARISON</span>
                      <h3>
                        {pair.reference_scenario} <ArrowRight size={14} />{" "}
                        {pair.comparison_scenario}
                      </h3>
                    </div>
                    <span className={`scenario-drift-status ${
                      pair.status === "COMPLETED" ? "completed" : "insufficient"
                    }`}>
                      {pair.status === "COMPLETED" ? "Completed" : "Insufficient data"}
                    </span>
                  </div>

                  <div className="scenario-drift-sample-line">
                    <span>
                      Reference: <strong>{pair.reference_count}</strong>
                    </span>
                    <span>
                      Comparison: <strong>{pair.comparison_count}</strong>
                    </span>
                  </div>

                  {pair.status === "COMPLETED" ? (
                    <div className="scenario-drift-feature-list">
                      {features.map((feature) => {
                        const result = pair.features?.[feature.key];
                        if (!result) return null;

                        return (
                          <div className="scenario-drift-feature" key={feature.key}>
                            <h4>{feature.name}</h4>
                            <div className="scenario-drift-stat-grid">
                              <div>
                                <span>PSI</span>
                                <strong>{formatNumber(result.psi, 6)}</strong>
                              </div>
                              <div>
                                <span>KS statistic</span>
                                <strong>{formatNumber(result.ks_statistic, 6)}</strong>
                              </div>
                              <div>
                                <span>KS p-value</span>
                                <strong>{formatNumber(result.ks_p_value, 8)}</strong>
                              </div>
                              <div>
                                <span>Reference mean</span>
                                <strong>{formatNumber(result.reference_mean, 2)}</strong>
                              </div>
                              <div>
                                <span>Comparison mean</span>
                                <strong>{formatNumber(result.comparison_mean, 2)}</strong>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="scenario-drift-insufficient">
                      {pair.message || "Not enough valid observations for this comparison."}
                    </p>
                  )}
                </article>
              ))}
            </div>

            <div className="scenario-drift-decision-section">
              <h3>Model decision distribution by scenario</h3>
              <p>
                These are model decisions, not confirmed fraud outcomes.
              </p>
              <div className="scenario-drift-decision-grid">
                {["NORMAL", "FRAUD", "MIXED"].map((name) => {
                  const detail = scenarioAnalysis.results?.scenarios?.[name];
                  const decisions = detail?.decision_distribution || {};
                  return (
                    <div className="scenario-drift-decision-card" key={name}>
                      <strong>{name}</strong>
                      <span>{detail?.total_transactions ?? 0} transactions</span>
                      <div>
                        <span>APPROVE</span>
                        <b>{decisions.APPROVE ?? 0}</b>
                      </div>
                      <div>
                        <span>REVIEW</span>
                        <b>{decisions.REVIEW ?? 0}</b>
                      </div>
                      <div>
                        <span>BLOCK</span>
                        <b>{decisions.BLOCK ?? 0}</b>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="scenario-drift-limitations">
              <ShieldCheck size={18} />
              <div>
                <strong>Research interpretation and limitations</strong>
                {(scenarioAnalysis.results?.interpretation || []).map((item, index) => (
                  <p key={index}>{item}</p>
                ))}
              </div>
            </div>
          </>
        )}

        {!scenarioAnalysis && !scenarioLoading && (
          <div className="drift-empty-inline">
            <BarChart3 size={27} />
            <strong>No scenario comparison loaded</strong>
            <span>Run the scenario analysis to view measured pairwise results.</span>
          </div>
        )}

        <div className="scenario-drift-history">
          <div className="drift-panel-heading">
            <div>
              <span>PERSISTED SCENARIO RECORDS</span>
              <h2>Scenario analysis history</h2>
              <p>Saved independently from chronological drift history.</p>
            </div>
            <button
              className="drift-refresh-btn"
              onClick={loadScenarioHistory}
              disabled={scenarioHistoryLoading}
              title="Refresh scenario history"
            >
              <RefreshCw
                size={16}
                className={scenarioHistoryLoading ? "drift-spin" : ""}
              />
            </button>
          </div>

          {scenarioHistoryLoading ? (
            <div className="drift-history-empty">
              <RefreshCw size={21} className="drift-spin" />
              Loading scenario history...
            </div>
          ) : scenarioHistoryError ? (
            <div className="drift-error">
              <AlertTriangle size={17} />
              <span>{scenarioHistoryError}</span>
            </div>
          ) : scenarioHistory.length === 0 ? (
            <div className="drift-history-empty">
              <History size={25} />
              <strong>No scenario analyses saved yet</strong>
              <p>Completed scenario comparisons will appear here.</p>
            </div>
          ) : (
            <div className="scenario-drift-history-list">
              {scenarioHistory.map((run) => (
                <div className="scenario-drift-history-row" key={run.id}>
                  <div>
                    <strong>Scenario analysis #{run.id}</strong>
                    <span>{formatDate(run.created_at)}</span>
                    <small>
                      {run.metrics?.total_labeled_scenario_transactions ?? 0} labelled transactions ·{" "}
                      {run.metrics?.completed_comparisons ?? 0}/
                      {run.metrics?.total_comparisons ?? 3} comparisons
                    </small>
                  </div>
                  <span className="scenario-drift-status completed">
                    {run.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

'''

source = source.replace(
    '      <section className="drift-panel drift-method-panel">',
    section + '      <section className="drift-panel drift-method-panel">',
    1
)

css_addition = r'''

/* Scenario-aware drift comparison dashboard */
.scenario-drift-panel {
  margin-top: 20px;
}

.scenario-drift-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 300px);
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
  padding: 15px;
  border: 1px solid #e5edf7;
  border-radius: 10px;
  background: #f8fafd;
}

.scenario-drift-intro > div {
  display: grid;
  gap: 6px;
}

.scenario-drift-intro strong {
  color: #405773;
  font-size: 12px;
}

.scenario-drift-intro span,
.scenario-drift-decision-section > p {
  color: #8795a8;
  font-size: 10px;
  line-height: 1.6;
}

.scenario-drift-run-btn {
  margin: 0;
}

.scenario-drift-count-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 18px 0;
}

.scenario-drift-count {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 15px;
  border: 1px solid #e8eef5;
  border-radius: 10px;
  background: #fff;
}

.scenario-drift-count > span {
  color: #8291a5;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .5px;
}

.scenario-drift-count strong {
  color: #273e5d;
  font-size: 24px;
  font-variant-numeric: tabular-nums;
}

.scenario-drift-count small {
  color: #91a0b2;
  font-size: 10px;
}

.scenario-drift-count.excluded {
  background: #f8fafd;
}

.scenario-drift-pair-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.scenario-drift-pair {
  min-width: 0;
  padding: 16px;
  border: 1px solid #e8eef5;
  border-radius: 11px;
  background: #fbfcfe;
}

.scenario-drift-pair-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 13px;
}

.scenario-drift-pair-heading > div > span {
  color: #8291a5;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: .6px;
}

.scenario-drift-pair-heading h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 7px 0 0;
  color: #405773;
  font-size: 13px;
}

.scenario-drift-status {
  display: inline-flex;
  flex-shrink: 0;
  padding: 5px 8px;
  border-radius: 6px;
  font-size: 8px;
  font-weight: 800;
  background: #eaf8f1;
  color: #25865f;
}

.scenario-drift-status.insufficient {
  color: #a66c28;
  background: #fff3e7;
}

.scenario-drift-sample-line {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 10px;
  margin-bottom: 12px;
  border-radius: 8px;
  background: #f2f6fb;
  color: #8291a5;
  font-size: 9px;
}

.scenario-drift-sample-line strong {
  color: #405773;
}

.scenario-drift-feature-list {
  display: grid;
  gap: 10px;
}

.scenario-drift-feature {
  padding: 12px;
  border: 1px solid #edf1f6;
  border-radius: 8px;
  background: #fff;
}

.scenario-drift-feature h4 {
  margin: 0 0 10px;
  color: #405773;
  font-size: 11px;
}

.scenario-drift-stat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.scenario-drift-stat-grid > div {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.scenario-drift-stat-grid span {
  color: #91a0b2;
  font-size: 8px;
}

.scenario-drift-stat-grid strong {
  color: #526982;
  font-size: 10px;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.scenario-drift-insufficient {
  padding: 12px;
  color: #a66c28;
  background: #fff8ee;
  border-radius: 8px;
  font-size: 10px;
  line-height: 1.6;
}

.scenario-drift-decision-section {
  margin-top: 22px;
}

.scenario-drift-decision-section h3 {
  margin: 0 0 5px;
  color: #405773;
  font-size: 13px;
}

.scenario-drift-decision-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.scenario-drift-decision-card {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 9px 12px;
  padding: 14px;
  border: 1px solid #e8eef5;
  border-radius: 10px;
  background: #fff;
}

.scenario-drift-decision-card > strong {
  color: #405773;
  font-size: 11px;
}

.scenario-drift-decision-card > span {
  grid-column: 1 / -1;
  color: #91a0b2;
  font-size: 9px;
}

.scenario-drift-decision-card > div {
  display: contents;
}

.scenario-drift-decision-card > div span {
  color: #8291a5;
  font-size: 9px;
}

.scenario-drift-decision-card > div b {
  color: #526982;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.scenario-drift-limitations {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 18px;
  padding: 14px;
  border: 1px solid #f1e5cf;
  border-radius: 10px;
  background: #fffaf1;
  color: #9d8056;
}

.scenario-drift-limitations > svg {
  flex-shrink: 0;
  margin-top: 1px;
}

.scenario-drift-limitations strong {
  display: block;
  margin-bottom: 8px;
  font-size: 11px;
}

.scenario-drift-limitations p {
  margin: 5px 0 0;
  color: #9d8056;
  font-size: 9px;
  line-height: 1.6;
}

.scenario-drift-history {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #edf1f6;
}

.scenario-drift-history .drift-panel-heading {
  margin-bottom: 12px;
}

.scenario-drift-history-list {
  display: grid;
}

.scenario-drift-history-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 13px 2px;
  border-top: 1px solid #edf1f6;
}

.scenario-drift-history-row > div {
  display: grid;
  gap: 5px;
  min-width: 0;
}

.scenario-drift-history-row strong {
  color: #405773;
  font-size: 11px;
}

.scenario-drift-history-row span,
.scenario-drift-history-row small {
  color: #91a0b2;
  font-size: 9px;
}

@media (max-width: 900px) {
  .scenario-drift-count-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .scenario-drift-pair-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .scenario-drift-intro {
    grid-template-columns: 1fr;
  }

  .scenario-drift-decision-grid {
    grid-template-columns: 1fr;
  }

  .scenario-drift-pair-heading {
    flex-direction: column;
  }

  .scenario-drift-stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
'''

jsx.write_text(source)
css.write_text(styles + "\n" + css_addition)

print("PATCH APPLIED")
print("Added scenario comparison UI, decision distributions and separate history.")
print("Existing chronological analysis and modal were preserved.")

result = subprocess.run(
    ["npm", "run", "build"],
    cwd=root,
    text=True
)
if result.returncode != 0:
    print("BUILD FAILED. Backups are available for recovery.")
    sys.exit(result.returncode)

print("FRONTEND PRODUCTION BUILD: PASS")
