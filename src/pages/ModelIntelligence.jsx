
import { useMemo } from "react";
import {
  BrainCircuit,
  ShieldCheck,
  AlertTriangle,
  Ban,
  Activity,
  Target,
  BarChart3,
  Award
} from "lucide-react";
import "./ModelIntelligence.css";

const MODEL_RESULTS = {
  name: "RandomForest V2",
  prAuc: 0.8484,
  rocAuc: 0.9976,
  precision: 0.102,
  recall: 0.991,
  threshold: 0.50,
  testRows: 918617,
  fraudCases: 4006,
  normalCases: 914611
};

function MetricCard({ label, value, description, icon: Icon }) {
  return (
    <div className="model-metric-card">
      <div className="model-metric-top">
        <span>{label}</span>
        <Icon size={19} />
      </div>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );
}

export default function ModelIntelligence({ transactions = [] }) {
  const stats = useMemo(() => {
    const models = {};
    const risks = { low: 0, medium: 0, high: 0 };
    const decisions = { APPROVE: 0, REVIEW: 0, BLOCK: 0 };

    transactions.forEach(tx => {
      const model = tx.model || "Unknown";
      models[model] = (models[model] || 0) + 1;

      const risk = Number(tx.risk_percentage ?? 0);

      if (risk < 30) risks.low++;
      else if (risk < 70) risks.medium++;
      else risks.high++;

      const decision = String(tx.decision || "").toUpperCase();

      if (decisions[decision] !== undefined) {
        decisions[decision]++;
      }
    });

    return { models, risks, decisions };
  }, [transactions]);

  const total = transactions.length || 1;

  const percentage = value =>
    ((value / total) * 100).toFixed(1);

  return (
    <section className="model-intelligence">

      <div className="model-overview-grid">
      <div className="model-overview-card model-heading-box">
      <div className="model-intelligence-heading">
        <div>
          <span className="model-eyebrow">AI MONITORING</span>
          <h2>
            <BrainCircuit size={22} />
            Model Intelligence
          </h2>
          <p>
            Monitor saved predictions, model performance and risk decisions.
          </p>
        </div>

        <span className="model-live-label">
          <Activity size={14} /> LIVE DATA
        </span>
      </div>

      </div>

      {/* Saved model records */}

      <div className="model-overview-card model-version-box">
      <div className="model-version-grid">
        {Object.entries(stats.models).map(([name, count]) => (
          <div className="model-version-card" key={name}>
            <span>MODEL VERSION</span>
            <h3>{name}</h3>
            <strong>{count.toLocaleString("en-IN")}</strong>
            <small>Saved transactions</small>
          </div>
        ))}

        {Object.keys(stats.models).length === 0 && (
          <div className="model-version-card">
            <span>MODEL VERSION</span>
            <h3>No model records</h3>
            <small>Transactions will appear here.</small>
          </div>
        )}
      </div>

      </div>

      {/* Model performance evaluation */}

      <div className="model-overview-card model-evaluation-box">
      <div className="model-performance-section">
        <div className="model-section-heading">
          <div>
            <span className="model-eyebrow">CHRONOLOGICAL TEST EVALUATION</span>
            <h3>
              <BarChart3 size={19} />
              XGBoost V1 Performance
            </h3>
            <p>
              Retrospective evaluation on the later transaction period,
              using the production nine-feature input pipeline.
            </p>
          </div>

          <span className="model-evaluation-badge">
            EVALUATED
          </span>
        </div>

        <div className="model-performance-card">
          <div className="model-performance-title">
            <div>
              <span>PRODUCTION MODEL</span>
              <h4>XGBoost V1</h4>
            </div>
            <Award size={24} />
          </div>

          <div className="model-metrics-grid">
            <MetricCard
              label="PR-AUC"
              value="0.9414"
              description="Average precision"
              icon={Target}
            />

            <MetricCard
              label="ROC-AUC"
              value="0.9989"
              description="ROC curve area"
              icon={Activity}
            />

            <MetricCard
              label="Precision at 0.90"
              value="91.73%"
              description="Predicted frauds that were fraud"
              icon={ShieldCheck}
            />

            <MetricCard
              label="Recall at 0.90"
              value="79.66%"
              description="Fraud-labelled cases detected"
              icon={AlertTriangle}
            />
          </div>

          <div className="model-evaluation-details">
            <div>
              <span>Test transactions</span>
              <strong>118,146</strong>
            </div>

            <div>
              <span>Fraud-labelled cases</span>
              <strong>1,642</strong>
            </div>

            <div>
              <span>Normal-labelled cases</span>
              <strong>116,504</strong>
            </div>

            <div>
              <span>Test step range</span>
              <strong>596–743</strong>
            </div>
          </div>

          <div className="model-threshold-comparison">
            <h4>Classification Threshold Analysis</h4>
            <p>
              Compare the precision, recall and F1 score at each threshold.
            </p>

            <div className="model-threshold-table-wrap">
              <table className="model-threshold-table">
                <thead>
                  <tr>
                    <th>Threshold</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1 Score</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>0.50</td>
                    <td>53.30%</td>
                    <td>98.78%</td>
                    <td>0.6924</td>
                  </tr>
                  <tr className="model-threshold-selected">
                    <td>0.90</td>
                    <td>91.73%</td>
                    <td>79.66%</td>
                    <td>0.8527</td>
                  </tr>
                  <tr>
                    <td>0.95</td>
                    <td>96.24%</td>
                    <td>74.73%</td>
                    <td>0.8413</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="model-threshold-comparison">
            <h4>Confusion Matrix</h4>
            <p>Actual classification counts from the chronological test set.</p>

            <div className="model-threshold-table-wrap">
              <table className="model-threshold-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Threshold 0.90</th>
                    <th>Threshold 0.95</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td>True Positives</td><td>1,308</td><td>1,227</td></tr>
                  <tr><td>False Positives</td><td>118</td><td>48</td></tr>
                  <tr><td>True Negatives</td><td>116,386</td><td>116,456</td></tr>
                  <tr><td>False Negatives</td><td>334</td><td>415</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="model-interpretation">
            <strong>Research interpretation</strong>
            <p>
              At threshold 0.90, XGBoost V1 achieved the highest F1 score
              among the three tested thresholds. At 0.95, precision improved
              and false positives decreased, but recall also decreased.
              Threshold selection therefore depends on the desired balance
              between missed fraud cases and false alerts.
            </p>
          </div>
        </div>

        <small className="model-disclaimer">
          Offline retrospective evaluation using dataset steps 596–743.
          The dataset contains synthetic labelled transactions. The model's
          original training split has not yet been independently verified,
          so these results are not proof of untouched test-set generalization
          or real-world UPI performance.
        </small>
      </div>

      </div>

      {/* Live risk distribution */}

      <div className="model-overview-card model-comparison-box">
      <div className="model-performance-section">
        <div className="model-section-heading">
          <div>
            <span className="model-eyebrow">TEST DATA EVALUATION</span>
            <h3>
              <BarChart3 size={19} />
              Model Performance Comparison
            </h3>
            <p>
              Measured classification performance on chronological test data.
            </p>
          </div>

          <span className="model-evaluation-badge">
            EVALUATED
          </span>
        </div>

        <div className="model-performance-card">
          <div className="model-performance-title">
            <div>
              <span>MODEL</span>
              <h4>{MODEL_RESULTS.name}</h4>
            </div>
            <Award size={24} />
          </div>

          <div className="model-metrics-grid">
            <MetricCard
              label="PR-AUC"
              value={MODEL_RESULTS.prAuc.toFixed(4)}
              description="Precision-recall area"
              icon={Target}
            />

            <MetricCard
              label="ROC-AUC"
              value={MODEL_RESULTS.rocAuc.toFixed(4)}
              description="ROC curve area"
              icon={Activity}
            />

            <MetricCard
              label="Fraud Precision"
              value={`${(MODEL_RESULTS.precision * 100).toFixed(1)}%`}
              description="Predicted frauds that were fraud"
              icon={ShieldCheck}
            />

            <MetricCard
              label="Fraud Recall"
              value={`${(MODEL_RESULTS.recall * 100).toFixed(1)}%`}
              description="Actual frauds detected"
              icon={AlertTriangle}
            />
          </div>

          <div className="model-evaluation-details">
            <div>
              <span>Test transactions</span>
              <strong>
                {MODEL_RESULTS.testRows.toLocaleString("en-IN")}
              </strong>
            </div>

            <div>
              <span>Fraud cases</span>
              <strong>
                {MODEL_RESULTS.fraudCases.toLocaleString("en-IN")}
              </strong>
            </div>

            <div>
              <span>Normal cases</span>
              <strong>
                {MODEL_RESULTS.normalCases.toLocaleString("en-IN")}
              </strong>
            </div>

            <div>
              <span>Classification threshold</span>
              <strong>{MODEL_RESULTS.threshold.toFixed(2)}</strong>
            </div>
          </div>

          <div className="model-interpretation">
            <strong>Performance interpretation</strong>
            <p>
              The model detects approximately 99.1% of actual fraud cases,
              but its fraud precision is approximately 10.2%.
              This means many legitimate transactions are also flagged.
              Threshold tuning is an important next step.
            </p>
          </div>
        </div>

        <div className="model-pending-card">
          <div>
            <span className="model-eyebrow">NEXT EVALUATION</span>
            <h4>XGBoost V1</h4>
            <p>
              Awaiting evaluation using the same chronological test split
              and comparable metrics.
            </p>
          </div>
          <span className="model-pending-badge">
            Pending evaluation
          </span>
        </div>

        <small className="model-disclaimer">
          These are offline test-set results for RandomForest V2,
          not live production performance. PR-AUC and ROC-AUC are
          ranking metrics. Precision and recall are measured at
          the stated classification threshold.
        </small>
      </div>

      </div>
      </div>

      {/* Live risk distribution */}

      <div className="model-risk-section">
        <h3>
          <ShieldCheck size={18} />
          Transaction Risk Distribution
        </h3>

        {[
          { key: "low", label: "Low risk", color: "#16a34a" },
          { key: "medium", label: "Medium risk", color: "#f59e0b" },
          { key: "high", label: "High risk", color: "#ef4444" }
        ].map(item => (
          <div className="model-risk-row" key={item.key}>
            <div className="model-risk-label">
              <span>{item.label}</span>
              <strong>
                {stats.risks[item.key]} ({percentage(stats.risks[item.key])}%)
              </strong>
            </div>

            <div className="model-risk-track">
              <div
                className="model-risk-fill"
                style={{
                  width: `${percentage(stats.risks[item.key])}%`,
                  background: item.color
                }}
              />
            </div>
          </div>
        ))}

        <small className="model-disclaimer">
          Risk bands are display categories based on model scores,
          not verified real-world fraud probabilities.
        </small>
      </div>

      {/* Live decisions */}

      <div className="model-decision-grid">
        <div>
          <ShieldCheck size={19} />
          <span>APPROVE</span>
          <strong>{stats.decisions.APPROVE}</strong>
        </div>

        <div>
          <AlertTriangle size={19} />
          <span>REVIEW</span>
          <strong>{stats.decisions.REVIEW}</strong>
        </div>

        <div>
          <Ban size={19} />
          <span>BLOCK</span>
          <strong>{stats.decisions.BLOCK}</strong>
        </div>
      </div>

    </section>
  );
}
