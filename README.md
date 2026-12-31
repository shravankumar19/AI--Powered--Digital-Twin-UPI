<h1 align="center">AI-Powered Digital Twin for UPI Transaction Intelligence and Fraud Detection</h1>

<p align="center">
  <b>DT-UPI | Digital Twin for UPI</b><br/>
  Simulate. Analyze. Explain. Investigate.
</p>

<p align="center">
  An intelligent full-stack platform for UPI transaction simulation, AI-powered fraud detection,
  explainable risk analysis, and financial transaction intelligence.
</p>

<p align="center">
  <a href="https://65.1.95.79" target="_blank">
    <img src="https://img.shields.io/badge/🚀_LIVE_DEMO-Visit_DT--UPI-success?style=for-the-badge" alt="Live Demo"/>
  </a>
</p>

<p align="center">
  <b>Live Website:</b> <a href="https://65.1.95.79">https://65.1.95.79</a>
</p>

> **Note:** DT-UPI is an academic and research-oriented simulation platform. Transactions and fraud detection results are simulated and do not represent real bank or UPI transactions.
</p>


---

## 1. Project Overview

DT-UPI is a full-stack AI-powered digital twin platform designed to simulate UPI transactions, analyze transaction behaviour, identify suspicious financial activities, and provide explainable AI-driven risk insights.

The platform integrates a modern React frontend, Python FastAPI backend, SQLite database, machine learning models, and interactive transaction intelligence tools.

It provides three dedicated role-based workspaces:

* 🛡️ Admin Workspace — Centralized platform administration, system monitoring, AI intelligence, and configuration.
* 🕵️ Fraud Analyst Workspace — Fraud alert analysis, investigation management, network exploration, and campaign intelligence.
* 👤 Simulation User Workspace — UPI transaction simulation, personal analytics, and digital twin insights.

## 2. Core Capabilities

* 💳 UPI transaction simulation and risk assessment.
* 🤖 Machine learning-based fraud detection using XGBoost.
* 🔍 Explainable AI using SHAP.
* 🧠 Digital twin and transaction behaviour analysis.
* 🕸️ Interactive fraud network visualization.
* 🚨 Fraud alerts and notification management.
* 🕵️ Investigation and case management.
* 📊 Transaction analytics and reporting.
* ⚙️ Configurable risk policies and thresholds.
* 🧪 Adversarial testing and research experimentation.
* 📈 Model registry and drift monitoring.
* 🔐 Authentication and role-based access control.

## 3. Technology Stack

🖥️ Frontend Technologies

Technology	Purpose
React 19	Component-based user interface
Vite	Frontend development and build tool
JavaScript	Application logic
CSS	Styling and responsive layouts
Lucide React	Icon library
Framer Motion	UI animations
Recharts	Data visualization
React Router DOM	Frontend routing

⚙️ Backend Technologies

Technology	Purpose
Python	Backend programming
FastAPI	REST API framework
Uvicorn	ASGI application server
SQLite	Database
Pydantic	Data validation
Password hashing	Secure password storage

🧠 AI & Machine Learning Technologies

Technology	Purpose
XGBoost	Fraud classification
Scikit-learn	Machine learning utilities
SHAP	Model explainability
Pandas	Data processing
NumPy	Numerical computation
Joblib	Model serialization

## 4. System Architecture

DT-UPI follows a modular full-stack architecture connecting the frontend, backend APIs, database, and AI/ML components.

```mermaid
flowchart TB
    A["🚀 DT-UPI Platform"]
    A --> F["🖥️ Frontend"]
    A --> B["⚙️ Backend"]
    F --> F1["React 19 + Vite"]
    F1 --> F2["Components and Pages"]
    F2 --> F3["Admin Workspace"]
    F2 --> F4["Fraud Analyst Workspace"]
    F2 --> F5["Simulation User Workspace"]
    B --> B1["Python + FastAPI"]
    B1 --> B2["REST APIs"]
    B2 --> DB[("SQLite Database")]
    B2 --> ML["🧠 AI / ML Engine"]
    ML --> M1["XGBoost V1"]
    ML --> M2["SHAP Explainability"]
    ML --> M3["Scikit-learn"]
    ML --> M4["Model Evaluation"]
    DB --> D1["Transactions and Users"]
    DB --> D2["Notifications"]
    DB --> D3["Investigations"]
    DB --> D4["Risk Rules and Audit Records"]
```

🔄 Application Workflow

1. Users interact with the React frontend.
2. Frontend services communicate with FastAPI endpoints.
3. Backend validates requests and processes transaction data.
4. The AI engine evaluates transaction risk.
5. SHAP supports the explanation of model predictions.
6. SQLite stores application records.
7. Results are presented through dashboards, alerts, and analytics.
## 5. Admin Workspace

A centralized administrative environment for platform management, operational monitoring, AI intelligence, and system configuration.

| No. | Module | Functionality |
|:---:|--------|---------------|
| 01 | 📊 Overview | Platform-wide operational dashboard |
| 02 | 🧠 Digital Twin | Digital twin monitoring and visualization |
| 03 | 💳 Transactions | Transaction monitoring and management |
| 04 | 🧪 Simulator | Transaction simulation controls |
| 05 | 🤖 AI Intelligence | AI risk and fraud intelligence |
| 06 | 🛡️ Adversarial Testing | Adversarial model testing |
| 07 | 🔬 Research Studio | Research experiments and analysis |
| 08 | 📈 Drift Monitor | Model and data drift monitoring |
| 09 | 🔄 Resilience Lab | System resilience experiments |
| 10 | 🖥️ System Observability | System health and operational monitoring |
| 11 | 📦 Model Registry | Machine learning model management |
| 12 | ⚖️ Risk Rules | Risk policies and threshold configuration |
| 13 | 📋 Audit & Compliance | Audit records and compliance monitoring |
| 14 | 🔔 Notification Centre | Administrative notifications |
| 15 | 👥 User Management | User accounts, roles, and status management |
| 16 | ⚙️ Settings & Configuration | Platform configuration |
| 17 | 🕵️ Investigations | Fraud investigation management |

## 6. Fraud Analyst Workspace

A dedicated fraud intelligence environment designed to help analysts examine suspicious transaction patterns, prioritize alerts, investigate cases, and explore financial networks.

### 🔎 Fraud Analyst Tools

| Tool | Functionality |
|------|---------------|
| 🚨 Alert Triage Centre | Review and prioritize fraud alerts with navigation to linked investigation cases. |
| 📊 Case Analytics | Analyze case volume, severity, status, and transaction statistics. |
| 🕸️ Fraud Network Explorer | Explore relationships between banks, accounts, merchants, and transactions through an interactive network graph. |
| 🕵️ Investigations | Review investigation cases, evidence, and case status. |
| 🎯 UPI Fraud Campaign Intelligence | Analyze potential coordinated fraud campaigns and suspicious transaction patterns. |
| 📂 Case Evidence Review | Examine transaction and evidence details associated with investigation cases. |
| 📈 Fraud Intelligence | Access relevant fraud intelligence and analytical insights. |
| 📩 Analyst Help & Support | Access analyst support information and assistance. |

## 7. Simulation User Workspace

A personal financial simulation environment that allows users to simulate UPI transactions, explore transaction history, and understand AI-generated risk insights.

| No. | Module | Functionality |
|:---:|--------|---------------|
| 01 | 📊 My Dashboard | Personal financial activity overview |
| 02 | 💳 UPI Transaction Simulator | Simulate UPI transactions |
| 03 | 📜 My Transactions | View personal transaction history |
| 04 | 🤖 My AI Risk Insights | Understand AI-generated transaction risk |
| 05 | 📈 Transaction Analytics | Visualize personal transaction activity |
| 06 | 🧠 My Digital Twin | Explore personal transaction behaviour |
| 07 | 🔔 Notification Centre | View transaction alerts and notifications |
| 08 | 👤 My Profile | Manage profile information |
| 09 | 🔐 Security & Privacy | Review account security and privacy settings |
| 10 | 🆘 Help & Support | Access support information |

## 8. AI Fraud Detection

The current backend is configured to use an XGBoost V1 classification model for transaction risk evaluation.

### 📊 Model Input Features

The model uses the following transaction features:

1. Transaction step.
2. Transaction amount.
3. Origin account balance.
4. Destination account balance.
5. Transaction type.

### 💳 Supported Transaction Types

`CASH_IN` · `CASH_OUT` · `DEBIT` · `PAYMENT` · `TRANSFER`

### 🔍 Explainable AI

SHAP TreeExplainer supports model explainability by identifying the contribution of individual transaction features to model predictions.

### 🚦 Risk Decisions

Backend risk rules and thresholds support transaction decisions such as:

- 🟢 Normal
- 🟡 Review
- 🔴 Block

The configured risk thresholds are managed through backend risk rules.

## 9. Security & Authentication

DT-UPI incorporates security-oriented application features:

- 🔑 User registration and login.
- 🔐 Password hashing.
- 👥 Role-based access control.
- 🛡️ Protected administrative operations.
- 📩 Email-based OTP workflows where configured.
- ✅ Frontend and backend input validation.
- 🔒 Session-based authentication.
- 📋 Audit and notification management.

Production deployment requires appropriate secret management, HTTPS, secure cookie configuration, and production-ready infrastructure.

## 10. Project Structure

The following tree represents the actual repository organization at a high level. Workspace modules are grouped by function for documentation; they are not separate physical directories inside src/pages/.

```text
AI--Powered--Digital-Twin-UPI/
│
├── 📁 backend/
│   ├── main.py
│   ├── database.py
│   ├── behaviour.py
│   ├── investigation.py
│   ├── research_engine.py
│   │
│   └── 📁 knowledge_base/
│       ├── __init__.py
│       ├── assistant_engine.py
│       ├── build_knowledge.py
│       └── knowledge.json
│
├── 📁 src/
│   ├── App.jsx
│   ├── App.css
│   ├── Auth.jsx
│   ├── Auth.css
│   ├── main.jsx
│   ├── NotificationContext.jsx
│   ├── index.css
│   ├── dark-theme.css
│   ├── transactionsimulator.js
│   │
│   ├── 📁 assets/
│   │   ├── hero.png
│   │   ├── react.svg
│   │   └── vite.svg
│   │
│   ├── 📁 components/
│   │   ├── BrandMark.jsx
│   │   ├── BrandMark.css
│   │   ├── Sidebar.jsx
│   │   ├── Topbar.jsx
│   │   └── Topbar.css
│   │
│   ├── 📁 pages/
│   │   ├── Dashboard.jsx
│   │   ├── SimulationDashboard.jsx
│   │   ├── Simulator.jsx
│   │   ├── Transactions.jsx
│   │   ├── MyTransactions.jsx
│   │   ├── AIIntelligence.jsx
│   │   ├── MyAIRiskInsights.jsx
│   │   ├── DigitalTwin.jsx
│   │   ├── MyDigitalTwinPremium.css
│   │   ├── AdversarialTesting.jsx
│   │   ├── ResearchStudio.jsx
│   │   ├── DriftMonitor.jsx
│   │   ├── ResilienceLab.jsx
│   │   ├── Observability.jsx
│   │   ├── ModelRegistry.jsx
│   │   ├── RiskRules.jsx
│   │   ├── AuditCompliance.jsx
│   │   ├── AuditLog.jsx
│   │   ├── NotificationCentre.jsx
│   │   ├── UserManagement.jsx
│   │   ├── SettingsPage.jsx
│   │   ├── Investigations.jsx
│   │   ├── AlertTriageCentre.jsx
│   │   ├── CaseAnalytics.jsx
│   │   ├── FraudNetworkExplorer.jsx
│   │   ├── UPIFraudCampaignIntelligence.jsx
│   │   ├── AnalystHelpSupport.jsx
│   │   ├── PersonalWorkspacePages.jsx
│   │   ├── MyProfile.jsx
│   │   ├── SecurityCentre.css
│   │   ├── HelpSupport.jsx
│   │   └── Other supporting page components and styles
│   │
│   └── 📁 services/
│       └── aiService.js
│
├── 📁 ml/
│   ├── upi_xgboost_v1.pkl
│   ├── train_model.py
│   ├── train_model_v2.py
│   ├── experiment_5_xgboost.py
│   ├── experiment_11_shap_xgboost.py
│   ├── experiment_7_drift.py
│   ├── compare_models_v2.py
│   ├── evaluate_model_v2.py
│   └── Other training, evaluation, and research scripts
│
├── 📁 public/
│   ├── favicon.svg
│   └── icons.svg
│
├── 📄 requirements.txt
├── 📄 package.json
├── 📄 package-lock.json
├── 📄 vite.config.js
├── 📄 index.html
├── 📄 .env.example
├── 📄 .gitignore
├── 📄 LICENSE
└── 📄 README.md
```

Repository organization note: Backup files, local databases, environment folders, private configuration files, and development-only datasets are intentionally excluded from this public project overview.

## 11. Getting Started

### Prerequisites

- Git
- Node.js and npm (the frontend dependencies and scripts are declared in `package.json`)
- Python 3.12 recommended

### 1. Clone the Repository

```bash
git clone https://github.com/shravankumar19/AI--Powered--Digital-Twin-UPI.git
cd AI--Powered--Digital-Twin-UPI
```

Run the remaining commands from the repository root.

### 2. Install Frontend Dependencies

The repository contains `package-lock.json`, so a clean, lockfile-based install is:

```bash
npm ci
```

Available frontend scripts from `package.json`:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint |

### 3. Set Up the Backend Python Environment

Create and activate a virtual environment with Python 3.12.

macOS/Linux:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Windows (PowerShell):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

The backend dependencies are installed from the repository's [`requirements.txt`](requirements.txt).

Create a local environment file from `.env.example` when local configuration is needed, and keep environment-specific secrets only in your local `.env`. Do not publish `.env` or include its values in documentation.

### 4. Start the Backend

With the virtual environment activated and dependencies installed, run the FastAPI application from `backend/main.py`:

```bash
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

The API entry point is `backend.main:app`.

### 5. Start the Frontend

In a second terminal at the repository root:

```bash
npm run dev
```

### 6. Access the Application

- Frontend development URL: the URL printed by Vite (normally `http://localhost:5173`)
- Backend API documentation: `http://localhost:8000/docs`

### Machine Learning Model Requirement

The repository includes the XGBoost V1 model artifact:

ml/upi_xgboost_v1.pkl

The backend must be able to access the compatible model at its configured model path. Install the required Python dependencies before starting the complete application.

## 12. Project Screenshots

### 🌐 Project Introduction
![DT-UPI Introduction](docs/images/01-introduction.png)

---

### 👤 Simulation User Workspace

#### User Dashboard
![User Dashboard](docs/images/02-user-dashboard.png)

#### UPI Transaction Simulator
![UPI Transaction Simulator](docs/images/03-transaction-simulator.png)

#### AI Risk Insights
![AI Risk Insights](docs/images/04-ai-risk-insights.png)

#### My Digital Twin
![My Digital Twin](docs/images/05-my-digital-twin.png)

#### Notification Centre
![Notification Centre](docs/images/06-notification-centre.png)

---

### 🕵️ Fraud Intelligence and Analyst Tools

#### Transactions Explorer
![Transactions Explorer](docs/images/07-transactions-explorer.png)

#### Alert Triage Centre
![Alert Triage Centre](docs/images/08-alert-triage-centre.png)

#### User and Access Management
![User and Access Management](docs/images/09-user-access-management.png)

#### AI Intelligence Centre
![AI Intelligence Centre](docs/images/10-ai-intelligence-centre.png)

#### Login Screen
![DT-UPI Login](docs/images/11-login-screen.png)

---

### 🛡️ Administration and Simulation

#### Simulator Workspace
![Simulator Workspace](docs/images/12-simulator-workspace.png)

#### User Simulation Dashboard
![User Simulation Dashboard](docs/images/13-user-simulation-dashboard.png)

#### Fraud Analyst Dashboard
![Fraud Analyst Dashboard](docs/images/14-fraud-analyst-dashboard.png)

#### Admin Command Centre
![Admin Command Centre](docs/images/15-admin-command-centre.png)

## 13. Research & Future Development

Potential research and development directions include:

* Advanced transaction behaviour modelling.
* Graph-based fraud detection.
* Coordinated fraud campaign analysis.
* Model robustness and adversarial evaluation.
* Data and concept drift analysis.
* Digital twin-based transaction simulation.
* Improved explainability and risk intelligence.

## 14. Project Information

Attribute	Details
Project Name	DT-UPI
Project Type	Full-Stack AI & Machine Learning Platform
Domain	FinTech, UPI, Fraud Detection
Frontend	React 19 + Vite
Backend	Python + FastAPI
Database	SQLite
AI Model	XGBoost V1
Explainability	SHAP
Architecture	Modular Full-Stack Application

## 15. License

This project is licensed under the MIT License. See the LICENSE file for details.

⸻

<p align="center">

🚀 DT-UPI — Turning Transaction Intelligence into Actionable Financial Insights.

Simulate. Analyze. Explain. Investigate.

</p>
