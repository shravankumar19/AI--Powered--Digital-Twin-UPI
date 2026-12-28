# 🚀 AI-Powered Digital Twin for UPI Transaction Intelligence and Fraud Detection

<p align="center">

**DT-UPI — Digital Twin for UPI**

An intelligent platform for transaction simulation, AI-powered fraud detection, explainable risk analysis, and financial intelligence.

</p>

---

## 🌐 Project Overview

DT-UPI is a full-stack AI-powered digital twin platform designed to simulate UPI transactions, analyze financial transaction behaviour, identify suspicious activities, and provide explainable AI-driven risk insights.

The platform integrates a modern React frontend, a Python FastAPI backend, machine learning-based fraud detection, transaction intelligence, and interactive digital twin visualizations.

It provides three dedicated workspaces:

- 🛡️ **Admin Workspace** — Platform administration, monitoring, configuration, and system intelligence.
- 🕵️ **Fraud Analyst Workspace** — Fraud detection, alert triage, network analysis, and investigation management.
- 👤 **Simulation User Workspace** — UPI transaction simulation, personal analytics, and digital twin insights.

DT-UPI aims to provide an integrated environment for understanding transaction behaviour and supporting intelligent financial fraud analysis.

## 📸 Screenshots

### Landing Page

[![DT-UPI landing page](docs/images/01-introduction.png)](docs/images/01-introduction.png)

### Login

[![Login screen](docs/images/11-login-screen.png)](docs/images/11-login-screen.png)

### 👤 Simulation User Workspace

**Dashboard overview**

[![User dashboard](docs/images/02-user-dashboard.png)](docs/images/02-user-dashboard.png)

**UPI transaction simulator**

[![UPI transaction simulator](docs/images/03-transaction-simulator.png)](docs/images/03-transaction-simulator.png)

**Simulator workspace**

[![Simulator workspace](docs/images/12-simulator-workspace.png)](docs/images/12-simulator-workspace.png)

**Simulation user dashboard**

[![Simulation user dashboard](docs/images/13-user-simulation-dashboard.png)](docs/images/13-user-simulation-dashboard.png)

**My AI risk insights**

[![AI risk insights](docs/images/04-ai-risk-insights.png)](docs/images/04-ai-risk-insights.png)

**My digital twin**

[![My digital twin](docs/images/05-my-digital-twin.png)](docs/images/05-my-digital-twin.png)

**Notification centre**

[![Notification centre](docs/images/06-notification-centre.png)](docs/images/06-notification-centre.png)

### 🕵️ Fraud Analyst Workspace

**Fraud intelligence dashboard**

[![Fraud analyst dashboard](docs/images/14-fraud-analyst-dashboard.png)](docs/images/14-fraud-analyst-dashboard.png)

**Alert triage centre**

[![Alert triage centre](docs/images/08-alert-triage-centre.png)](docs/images/08-alert-triage-centre.png)

### 🛡️ Admin Workspace

**Admin command centre**

[![Admin command centre](docs/images/15-admin-command-centre.png)](docs/images/15-admin-command-centre.png)

**Transactions explorer**

[![Transactions explorer](docs/images/07-transactions-explorer.png)](docs/images/07-transactions-explorer.png)

**AI intelligence centre**

[![AI intelligence centre](docs/images/10-ai-intelligence-centre.png)](docs/images/10-ai-intelligence-centre.png)

**User & access management**

[![User access management](docs/images/09-user-access-management.png)](docs/images/09-user-access-management.png)

## 🧭 Pages to Visit

Every page a visitor should check, grouped by workspace. Pages with a screenshot in the gallery above are marked 📸.

**Public**

| Page | Purpose | Screenshot |
|---|---|---|
| Landing page | Introduction to DT-UPI | 📸 |
| Login | Sign in to a workspace | 📸 |

**👤 Simulation User Workspace**

| Page | Purpose | Screenshot |
|---|---|---|
| Overview | Personal activity summary | 📸 |
| UPI Transaction Simulator | Run simulated payments | 📸 |
| My Transactions | Personal transaction history | |
| My AI Risk Insights | Explanations of risk scores | 📸 |
| Transaction Analytics | Activity charts | |
| My Digital Twin | Personal behaviour profile | 📸 |
| Notification Centre | Alerts and notifications | 📸 |
| My Profile | Profile details | |
| Security & Privacy | Account security settings | |
| Help & Support | Support information | |

**🕵️ Fraud Analyst Workspace**

| Page | Purpose | Screenshot |
|---|---|---|
| Overview | Fraud intelligence dashboard | 📸 |
| Alert Triage Centre | Prioritised fraud alerts | 📸 |
| Case Analytics | Case volume and status | |
| Fraud Network Explorer | Interactive network graph | |
| UPI Fraud Campaign Intelligence | Coordinated campaign patterns | |
| Investigations | Case review and evidence | |

**🛡️ Admin Workspace**

| Page | Purpose | Screenshot |
|---|---|---|
| Overview | Platform command centre | 📸 |
| Digital Twin | Digital twin monitoring | |
| Transactions | Transactions explorer | 📸 |
| Simulator | Simulation controls | |
| AI Intelligence | Model health and detection pipeline | 📸 |
| Adversarial Testing | Adversarial model testing | |
| Research Studio | Research experiments | |
| Drift Monitor | Model and data drift | |
| Resilience Lab | System resilience experiments | |
| System Observability | System health | |
| Model Registry | ML model management | |
| Risk Rules | Thresholds and policies | |
| Audit & Compliance | Audit records | |
| Notification Centre | Administrative notifications | |
| User Management | Accounts, roles and status | 📸 |
| Settings & Configuration | Platform configuration | |
| Investigations | Fraud investigation management | |

## ✨ Core Capabilities

- 💳 UPI transaction simulation and risk assessment.
- 🤖 AI-powered fraud detection using XGBoost.
- 🔍 Explainable AI using SHAP.
- 🧠 Digital twin and transaction behaviour analysis.
- 🕸️ Interactive fraud network visualization.
- 🚨 Real-time-style risk alerts and notification management.
- 🕵️ Fraud investigation and case management.
- 📊 Transaction analytics and reporting.
- ⚙️ Risk policy and threshold management.
- 🧪 Adversarial testing and research experimentation.
- 📈 Model registry and drift monitoring.
- 🔐 Authentication and role-based access control.

## 🏗️ System Architecture

DT-UPI follows a modular full-stack architecture connecting the frontend, backend APIs, database, and machine learning components.

```text
                 DT-UPI PLATFORM
                        │
          ┌─────────────┴─────────────┐
          │                           │
     FRONTEND                    BACKEND
   React 19 + Vite              Python + FastAPI
          │                           │
          │                      REST APIs
          │                           │
          │             ┌─────────────┴────────────┐
          │             │                          │
          │         SQLite Database          AI / ML Engine
          │             │                          │
          │        Transactions               XGBoost V1
          │        Users                      SHAP
          │        Notifications              Scikit-learn
          │        Investigations             Model Evaluation
          │             │                          │
          └─────────────┴──────────────────────────┘
                        │
               THREE WORKSPACES
                        │
          ┌─────────────┼─────────────┐
          │             │             │
        ADMIN       FRAUD ANALYST   SIMULATION USER
```

## 🖥️ Frontend Technologies

| Technology | Purpose |
|---|---|
| React 19 | Component-based user interface |
| Vite | Frontend development and build tool |
| JavaScript | Frontend application logic |
| CSS | Styling and responsive layouts |
| Lucide React | Icons |
| Framer Motion | UI animations and transitions |
| Recharts | Charts and data visualization |
| React Router DOM | Application routing |

### 🎨 Frontend Features

- Responsive dashboards and workspaces.
- Interactive charts and analytics.
- Animated user interface elements.
- Transaction simulation interface.
- Fraud network visualization.
- Role-based navigation.
- Notification and alert interfaces.
- User profile and security interfaces.

## ⚙️ Backend Technologies

| Technology | Purpose |
|---|---|
| Python | Backend application logic |
| FastAPI | REST API framework |
| SQLite | Relational database |
| Uvicorn | ASGI application server |
| Pydantic | Data validation |
| Pandas | Data processing |
| NumPy | Numerical operations |
| Joblib | Model serialization and loading |

### 🔧 Backend Capabilities

- 🔐 User registration, login, and authentication.
- 👥 Role-based access control.
- 💳 Transaction creation and retrieval.
- 🤖 AI-based transaction risk prediction.
- 🚨 Notification creation and management.
- 🕵️ Investigation and case management.
- ⚖️ Risk rule and threshold management.
- 📊 Analytics and reporting APIs.
- 🧪 Research and model monitoring support.
- 🔒 Password hashing and security controls.

## 🧠 AI & Machine Learning

The current fraud detection pipeline uses an XGBoost V1 classification model.

**Machine Learning Technologies**

- XGBoost — Fraud classification.
- Scikit-learn — Data preprocessing and model utilities.
- SHAP — Model explainability.
- Pandas — Dataset processing.
- NumPy — Numerical computation.
- Joblib — Model artifact serialization.

### 📊 Model Features

The model uses the following transaction features:

1. Transaction step.
2. Transaction amount.
3. Origin account balance.
4. Destination account balance.
5. Transaction type.

Supported transaction types: `CASH_IN` · `CASH_OUT` · `DEBIT` · `PAYMENT` · `TRANSFER`

### 🔍 Explainable AI

SHAP TreeExplainer is used to help explain model predictions by identifying the contribution of individual transaction features.

### 🚦 Risk Classification

The backend evaluates model predictions against configurable risk rules and thresholds to support risk decisions such as:

- 🟢 Normal
- 🟡 Review
- 🔴 Block

The decision thresholds are managed through the backend risk-rule configuration.

## 🛡️ Platform Workspaces

### 1. 🛡️ Admin Workspace

A centralized administrative environment for platform monitoring, configuration, AI intelligence, and operational management.

| No. | Module | Purpose |
|---|---|---|
| 01 | Overview | Platform-wide operational dashboard |
| 02 | Digital Twin | Digital twin monitoring and visualization |
| 03 | Transactions | Transaction monitoring and management |
| 04 | Simulator | Transaction simulation controls |
| 05 | AI Intelligence | AI risk and fraud intelligence |
| 06 | Adversarial Testing | Adversarial model testing |
| 07 | Research Studio | Research experiments and analysis |
| 08 | Drift Monitor | Model and data drift monitoring |
| 09 | Resilience Lab | System resilience experiments |
| 10 | System Observability | System health and operational monitoring |
| 11 | Model Registry | ML model management |
| 12 | Risk Rules | Risk policies and threshold configuration |
| 13 | Audit & Compliance | Audit records and compliance monitoring |
| 14 | Notification Centre | Administrative notifications |
| 15 | User Management | User accounts, roles, and status management |
| 16 | Settings & Configuration | Platform configuration |
| 17 | Investigations | Fraud investigation management |

### 2. 🕵️ Fraud Analyst Workspace

A dedicated fraud intelligence environment designed to help analysts detect suspicious transaction patterns, review alerts, investigate cases, and understand fraud networks.

**🔎 Fraud Analyst Tools**

| Tool | Description |
|---|---|
| 🚨 Alert Triage Centre | Review and prioritize fraud alerts with direct navigation to linked investigation cases. |
| 📊 Case Analytics | Analyze investigation volume, case status, severity, and transaction statistics. |
| 🕸️ Fraud Network Explorer | Explore relationships between banks, accounts, merchants, and transactions through an interactive network graph. |
| 🕵️ Investigation Workflows | Examine cases, review evidence, and manage investigation status. |
| 🎯 UPI Fraud Campaign Intelligence | Analyze potential coordinated fraud campaigns and suspicious transaction patterns. |
| 📂 Case Evidence Review | Inspect transaction and evidence details associated with investigation cases. |

### 3. 👤 Simulation User Workspace

A personal financial simulation environment that allows users to perform UPI simulations and understand their transaction risk.

| No. | Module | Purpose |
|---|---|---|
| 01 | My Dashboard | Personal financial activity overview |
| 02 | UPI Transaction Simulator | Simulate UPI transactions |
| 03 | My Transactions | View personal transaction history |
| 04 | My AI Risk Insights | Understand AI-generated transaction risk |
| 05 | Transaction Analytics | Visualize personal transaction activity |
| 06 | My Digital Twin | Explore personal transaction behaviour |
| 07 | Notification Centre | View transaction alerts and notifications |
| 08 | My Profile | Manage profile information |
| 09 | Security & Privacy | Review account security and privacy settings |
| 10 | Help & Support | Access support information |

## 🗂️ Project Structure

The repository is organized into frontend, backend, machine learning, documentation, and configuration components.

```text
AI--Powered--Digital-Twin-UPI/
│
├── 📁 backend/
│   ├── main.py
│   ├── database.py
│   ├── behaviour.py
│   ├── investigation.py
│   ├── research_engine.py
│   ├── 📁 ml/
│   ├── 📁 routes/
│   ├── 📁 services/
│   ├── 📁 schemas/
│   └── requirements.txt
│
├── 📁 src/
│   ├── 📁 assets/
│   ├── 📁 components/
│   ├── 📁 pages/
│   ├── 📁 layouts/
│   ├── 📁 context/
│   ├── 📁 services/
│   ├── 📁 hooks/
│   ├── App.jsx
│   └── main.jsx
│
├── 📁 public/
│
├── 📁 ml/
│   ├── upi_xgboost_v1.pkl
│   ├── experiment_5_xgboost.py
│   ├── train_model_v2.py
│   └── research and evaluation scripts
│
├── 📁 docs/
│   ├── 📁 images/
│   ├── project-overview.md
│   ├── system-architecture.md
│   ├── database-design.md
│   └── research-roadmap.md
│
├── 📄 .env.example
├── 📄 .gitignore
├── 📄 package.json
├── 📄 package-lock.json
├── 📄 LICENSE
└── 📄 README.md
```

> **Note:** This is a high-level architectural representation. Directory names should be checked against the current repository before treating every illustrative folder as an existing path.

## 🔐 Security & Authentication

The platform includes security-oriented application features:

- User authentication and session management.
- Password hashing.
- Role-based workspace access.
- Input validation.
- Protected administrative operations.
- Restricted public role assignment.
- Notification and audit management.

**Security note:** Production deployment requires properly configured secrets, HTTPS, secure cookie settings, and a production-ready database and infrastructure configuration.

## 🚀 Getting Started

### Prerequisites

- Node.js and npm.
- Python 3.12 or a compatible Python environment.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/shravankumar19/AI--Powered--Digital-Twin-UPI.git
cd AI--Powered--Digital-Twin-UPI
```

### 2. Install Frontend Dependencies

```bash
npm ci
```

### 3. Configure the Backend Environment

```bash
python3 -m venv backend/venv
source backend/venv/bin/activate
pip install -r backend/requirements.txt
```

Configure environment variables using `.env.example`. Keep actual secrets in your local `.env` file and never commit them.

### 4. Start the Backend

From the repository root:

```bash
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### 5. Start the Frontend

Open another terminal:

```bash
npm run dev
```

The Vite development server will display the local frontend URL in the terminal.

### 6. Access the Backend API Documentation

When the backend is running, open: http://localhost:8000/docs

## 🤖 Machine Learning Model

The repository includes the XGBoost V1 model artifact at `ml/upi_xgboost_v1.pkl`.

The backend must be able to access this compatible artifact at its configured model path. Follow the backend requirements and configuration before running the complete application.

## 🔬 Research & Future Development

Potential research and development directions include:

- Advanced transaction behaviour modelling.
- Graph-based fraud detection.
- Coordinated fraud campaign analysis.
- Model robustness and adversarial evaluation.
- Data and concept drift analysis.
- Digital twin-based transaction simulation.
- Improved explainability and risk intelligence.

## 👨‍💻 Project Information

| Field | Details |
|---|---|
| Project Name | DT-UPI |
| Project Type | Full-Stack AI & Machine Learning Platform |
| Domain | FinTech, UPI, Fraud Detection |
| Frontend | React 19 + Vite |
| Backend | Python + FastAPI |
| Database | SQLite |
| AI Model | XGBoost V1 |
| Explainability | SHAP |
| Architecture | Modular Full-Stack Application |

## 📜 License

This project is licensed under the MIT License. See the LICENSE file for details.

---

<p align="center">

🚀 **DT-UPI — Turning Transaction Intelligence into Actionable Financial Insights.**

*Simulate. Analyze. Explain. Investigate.*

</p>
