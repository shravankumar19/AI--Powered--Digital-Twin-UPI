# AI-Powered Digital Twin for UPI Transaction Intelligence and Fraud Detection

**DT-UPI** is an AI-powered digital twin platform designed to simulate UPI transactions, analyze transaction behavior, identify potential fraud, and provide explainable AI-driven risk insights.

The platform combines transaction simulation, machine learning, fraud analytics, investigation workflows, and digital twin visualization in an integrated environment.

## Project Overview

DT-UPI provides an intelligent environment for understanding financial transaction behavior and detecting suspicious activity through machine learning and transaction intelligence.

### Core Capabilities

- UPI transaction simulation and risk assessment.
- AI-powered fraud detection using XGBoost.
- Explainable AI using SHAP.
- Digital twin and transaction network visualization.
- Fraud investigation and alert management.
- Risk policy and threshold management.
- Transaction analytics and reporting.
- Model monitoring and research experimentation.
- Role-based workspaces.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Build Tool | Vite |
| UI | CSS, Lucide React |
| Animations | Framer Motion |
| Charts | Recharts |
| Backend | Python, FastAPI |
| Database | SQLite |
| Machine Learning | XGBoost, Scikit-learn |
| Explainable AI | SHAP |
| Data Processing | Pandas, NumPy |
| Model Serialization | Joblib |

## Platform Workspaces

### 1. Admin Workspace

Administrative monitoring and system management:

1. Overview
2. Digital Twin
3. Transactions
4. Simulator
5. AI Intelligence
6. Adversarial Testing
7. Research Studio
8. Drift Monitor
9. Resilience Lab
10. System Observability
11. Model Registry
12. Risk Rules
13. Audit & Compliance
14. Notification Centre
15. User Management
16. Settings & Configuration
17. Investigations

### 2. Fraud Analyst Workspace

- Alert Triage Centre
- Case Analytics
- Fraud Network Explorer
- Investigation workflows
- UPI Fraud Campaign Intelligence

### 3. Simulation User Workspace

- My Dashboard
- UPI Transaction Simulator
- My Transactions
- My AI Risk Insights
- Transaction Analytics
- My Digital Twin
- Notification Centre
- My Profile
- Security & Privacy
- Help & Support

## AI Fraud Detection

The current backend is configured to load an XGBoost V1 classification model.

The model uses these transaction features:

- Transaction step
- Transaction amount
- Origin account balance
- Destination account balance
- Transaction type

Transaction types include CASH_IN, CASH_OUT, DEBIT, PAYMENT, and TRANSFER.

SHAP TreeExplainer supports model explainability.

The current risk decision thresholds are managed through backend risk rules.

**Model prerequisite:** The trained `ml/upi_xgboost_v1.pkl` artifact is not currently included in this repository. The backend requires this file during startup. A compatible model must be generated or supplied before running the complete backend.

## Project Structure

```text
UPI-TWIN/
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── behaviour.py
│   ├── investigation.py
│   └── research_engine.py
├── ml/
│   ├── experiment_5_xgboost.py
│   ├── train_model_v2.py
│   └── research and evaluation scripts
├── public/
├── src/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```


## Getting Started

```bash
git clone https://github.com/shravankumar19/dt-upi.git
cd dt-upi
npm ci
npm run dev
```

The backend requires the compatible `ml/upi_xgboost_v1.pkl` model artifact, which is not included. See `requirements.txt` and `.env.example` for backend setup.

## License

MIT License. See [LICENSE](LICENSE).
