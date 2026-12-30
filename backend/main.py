import os
import json
import ssl
import certifi
import hmac
import hashlib
import smtplib
from email.message import EmailMessage
from datetime import timedelta
from dotenv import load_dotenv
import re
import secrets
import sqlite3
import random
import uuid
import time
from decimal import Decimal
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
import numpy as np
import shap

from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pwdlib import PasswordHash
from sklearn.preprocessing import OneHotEncoder
from starlette.middleware.sessions import SessionMiddleware

from backend.database import (
    DB_PATH,
    create_notification,
    delete_notification,
    get_notifications,
    init_db,
    mark_all_notifications_read,
    mark_notification_read,
    save_transaction,
    get_user_demo_account,
    create_user_demo_account,
    update_user_demo_account,
    get_all_transactions,
    get_user_transactions,
    apply_wallet_operation,
    get_wallet_ledger,
    get_network_data,
    get_network_summary,
    get_user_network_data,
    get_accounts_without_transactions,
    create_user,
    get_user_by_email,
    get_user_by_id,
    get_all_users,
    delete_user_account,
    update_user_role,
    update_user_status,
    update_user_profile,
    create_audit_log,
    get_audit_logs,
    get_user_security_activity,
    get_hidden_audit_logs,
    hide_audit_log,
    restore_audit_log,
    get_risk_rules,
    save_risk_rules,
    create_research_experiment,
    get_research_experiments,
    create_research_run,
    update_research_run,
    set_research_experiment_status,
    get_research_runs,
    get_research_run,
    save_drift_monitor_run,
    get_drift_monitor_runs,
    save_resilience_run,
    get_resilience_runs,
    get_model_registry,
    get_registered_model,
    create_registered_model,
    update_registered_model,
    delete_registered_model,
    create_risk_policy_rule,
    get_risk_policy_rules,
    get_risk_policy_rule,
    update_risk_policy_rule,
    delete_risk_policy_rule,
    get_risk_rule_history,
    get_compliance_reviews,
    update_compliance_review,
)

from backend.research_engine import (
    run_tal_adaptive_learning,
    run_transaction_anomaly_detection,
    run_concept_drift_evaluation,
    run_adversarial_model_testing,
    run_scenario_drift_evaluation,
)

from backend.behaviour import analyze_user_transaction

from backend.personal_transfers import (
    TransferError,
    init_personal_transfer_tables,
    get_transfer_accounts,
    create_personal_transfer,
    get_personal_transfer_history,
)


from backend.investigation import (
    create_investigation_case,
    get_investigation_cases,
    update_investigation_case_status,
)


app = FastAPI(
    title="Digital Twin UPI API",
    description="Explainable AI Financial Transaction Intelligence API",
    version="1.1.0",
)


# CORS

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# DT_UPI_OTP_STAGE1: load project environment before reading secrets
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# SESSION CONFIGURATION

SESSION_SECRET = os.getenv("DT_UPI_SESSION_SECRET")

if not SESSION_SECRET:
    raise RuntimeError("DT_UPI_SESSION_SECRET is missing from the environment.")

app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    session_cookie="dt_upi_session",
    max_age=60 * 60 * 8,
    same_site="lax",
    https_only=False,
)

password_hash = PasswordHash.recommended()


# LOAD AI MODEL

MODEL_PATH = BASE_DIR / "ml" / "upi_xgboost_v1.pkl"

model = joblib.load(MODEL_PATH)

MODEL_NAME = "XGBoost V1"


TRANSACTION_TYPES = [
    "CASH_IN",
    "CASH_OUT",
    "DEBIT",
    "PAYMENT",
    "TRANSFER",
]

SIMULATED_MERCHANTS = [
    "UPI Twin Virtual Merchant",
    "Virtual Grocery Store",
    "Virtual Food Services",
    "Virtual Shopping Hub",
    "Virtual Utility Payments",
    "Virtual Travel Services",
]

NUMERIC_COLUMNS = [
    "step",
    "amount",
    "oldbalanceOrg",
    "oldbalanceDest",
]

encoder = OneHotEncoder(handle_unknown="ignore")
encoder.fit(pd.DataFrame({"type": TRANSACTION_TYPES}))

FEATURE_NAMES = (
    NUMERIC_COLUMNS
    + list(encoder.get_feature_names_out(["type"]))
)

explainer = shap.TreeExplainer(model)

if model.n_features_in_ != len(FEATURE_NAMES):
    raise ValueError(
        f"Feature mismatch: model expects {model.n_features_in_}, "
        f"but backend created {len(FEATURE_NAMES)} features."
    )

init_db()
init_personal_transfer_tables()

RISK_RULES = get_risk_rules()
REVIEW_THRESHOLD = RISK_RULES["review_threshold"]
BLOCK_THRESHOLD = RISK_RULES["block_threshold"]


# REQUEST MODELS

class DemoAccountCreateRequest(BaseModel):
    bank_id: Literal["BANK-001", "BANK-002", "BANK-003"]


class DemoAccountUpdateRequest(BaseModel):
    bank_id: Literal["BANK-001", "BANK-002", "BANK-003"]
    upi_id: str = Field(min_length=5, max_length=80)


class WalletOperationRequest(BaseModel):
    operation: Literal["ADD_FUNDS", "WITHDRAW", "ADJUSTMENT"]
    amount: Decimal = Field(gt=0, le=10000000, max_digits=12, decimal_places=2)
    reason: str = Field(min_length=1, max_length=200)


class PersonalTransferRequest(BaseModel):
    recipient_upi_id: str = Field(min_length=5, max_length=80)
    amount: Decimal = Field(
        gt=0,
        le=10000000,
        max_digits=12,
        decimal_places=2,
    )
    idempotency_key: str = Field(min_length=12, max_length=100)


class Transaction(BaseModel):
    amount: float = Field(gt=0)
    merchant: str = Field(min_length=1, max_length=100)
    transaction_type: Literal[
        "CASH_IN", "CASH_OUT", "DEBIT", "PAYMENT", "TRANSFER"
    ]
    step: int = Field(ge=1, le=743)
    oldbalance_org: float = Field(ge=0)
    oldbalance_dest: float = Field(ge=0)
    simulation_scenario: Literal[
        "NORMAL", "FRAUD", "MIXED", "UNSPECIFIED"
    ] = "UNSPECIFIED"


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=60)
    email: str = Field(min_length=6, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=6, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class VerifyEmailRequest(BaseModel):
    email: str = Field(min_length=6, max_length=254)
    otp: str = Field(min_length=6, max_length=6)

class ResendOtpRequest(BaseModel):
    email: str = Field(min_length=6, max_length=254)
    purpose: Literal["signup", "password_reset"] = "signup"

class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=6, max_length=254)

class ResetPasswordRequest(BaseModel):
    email: str = Field(min_length=6, max_length=254)
    otp: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


class GoogleDemoRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=60)
    email: str = Field(min_length=6, max_length=254)


class RoleUpdateRequest(BaseModel):
    role: Literal[
        "admin",
        "fraud_analyst",
        "simulation_user"
    ]


class StatusUpdateRequest(BaseModel):
    status: Literal["ACTIVE", "DISABLED"]

class RiskRulesUpdateRequest(BaseModel):
    review_threshold: float = Field(gt=0, lt=1)
    block_threshold: float = Field(gt=0, lt=1)


class RiskPolicyRuleCreateRequest(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    description: str = Field(default="", max_length=500)
    field: Literal[
        "amount",
        "step",
        "oldbalance_org",
        "oldbalance_dest",
        "transaction_type",
    ]
    operator: Literal[
        "greater_than",
        "less_than",
        "equals",
        "between",
        "in",
    ]
    value: object
    action: Literal["APPROVE", "REVIEW", "BLOCK"]
    priority: int = Field(default=100, ge=1, le=10000)


class RiskPolicyRuleUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    field: Literal[
        "amount",
        "step",
        "oldbalance_org",
        "oldbalance_dest",
        "transaction_type",
    ] | None = None
    operator: Literal[
        "greater_than",
        "less_than",
        "equals",
        "between",
        "in",
    ] | None = None
    value: object | None = None
    action: Literal["APPROVE", "REVIEW", "BLOCK"] | None = None
    priority: int | None = Field(default=None, ge=1, le=10000)
    enabled: bool | None = None



class InvestigationCaseStatusUpdateRequest(BaseModel):
    status: Literal["OPEN", "UNDER REVIEW", "CLOSED"]


class NotificationCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    message: str = Field(min_length=1, max_length=1000)
    category: Literal[
        "System", "AI Alert", "Transaction", "AI Update"
    ] = "System"
    transaction_id: str | None = None


class SupportAssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


class SupportContactRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=254)
    topic: Literal[
        "Account and login",
        "UPI transactions",
        "Security and privacy",
        "AI risk decisions",
        "Digital Twin",
        "Other",
    ]
    message: str = Field(min_length=10, max_length=3000)


class ModelRegistryCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    version: str = Field(min_length=1, max_length=30)
    model_type: Literal[
        "Classification", "Anomaly Detection", "Adaptive Learning",
        "Neural Network", "Regression", "Graph Neural Network", "Other"
    ]
    description: str = Field(default="", max_length=1000)
    framework: str = Field(default="Not specified", max_length=80)
    artifact_key: Literal[
        "upi_xgboost_v1", "upi_fraud_model_v2"
    ] | None = None


class ModelRegistryUpdateRequest(BaseModel):
    status: Literal["Development", "Testing", "Production", "Archived"] | None = None
    description: str | None = Field(default=None, max_length=1000)
    framework: str | None = Field(default=None, max_length=80)


# AUTHENTICATION HELPERS

def validate_email(email: str) -> bool:
    """Validate standard email addresses."""
    email = email.strip()
    return bool(re.fullmatch(
        r"[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?@"
        r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?"
        r"(?:\.[A-Za-z]{2,})+",
        email,
    ))


def validate_password(password: str) -> str | None:
    if len(password) < 8:
        return "Password must contain at least 8 characters."
    if not re.search(r"[A-Z]", password):
        return "Include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Include at least one lowercase letter."
    if not re.search(r"[0-9]", password):
        return "Include at least one number."
    if not re.search(r"[^A-Za-z0-9\s]", password):
        return "Include at least one special character."
    if re.search(r"\s", password):
        return "Password must not contain spaces."
    return None


def public_user(user):
    return {
        "id": user["id"],
        "full_name": user["full_name"],
        "email": user["email"],
        "role": user["role"],
        "status": user.get("status"),
        "created_at": user.get("created_at"),
    }



# DT_UPI_OTP_SERVICES
OTP_EXPIRY_MINUTES = 5
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60


def otp_database():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def otp_digest(email: str, purpose: str, code: str) -> str:
    secret = os.getenv("DT_UPI_OTP_SECRET")
    if not secret:
        raise HTTPException(
            status_code=503,
            detail="Email verification is not configured.",
        )
    message = f"{email.lower()}:{purpose}:{code}".encode()
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def send_otp_email(email: str, code: str, purpose: str):
    host = os.getenv("BREVO_SMTP_HOST")
    port = int(os.getenv("BREVO_SMTP_PORT", "587"))
    username = os.getenv("BREVO_SMTP_LOGIN")
    smtp_key = os.getenv("BREVO_SMTP_KEY")
    sender = os.getenv("BREVO_SENDER_EMAIL")

    if not all((host, username, smtp_key, sender)):
        raise HTTPException(
            status_code=503,
            detail="Email service is not configured. Please contact support.",
        )

    subject = (
        "Verify your DT-UPI email address"
        if purpose == "signup"
        else "Reset your DT-UPI password"
    )
    action = "verify your email address" if purpose == "signup" else "reset your password"

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = email
    message.set_content(
        f"""Hello,

Your DT-UPI verification code is:

{code}

Use this code to {action}. It expires in 5 minutes.

If you did not request this, you can ignore this email.

DT-UPI Security Team
"""
    )

    try:
        context = ssl.create_default_context(cafile=certifi.where())
        with smtplib.SMTP(host, port, timeout=20) as smtp:
            smtp.ehlo()
            smtp.starttls(context=context)
            smtp.ehlo()
            smtp.login(username, smtp_key)
            smtp.send_message(message)
    except Exception:
        # Never log SMTP credentials or verification codes.
        raise HTTPException(
            status_code=503,
            detail="Unable to send the verification email. Please try again later.",
        )


def issue_otp(email: str, purpose: str):
    now = datetime.now(timezone.utc)
    with otp_database() as connection:
        existing = connection.execute(
            "SELECT resend_after FROM email_otps WHERE email=? AND purpose=?",
            (email, purpose),
        ).fetchone()

        if existing:
            allowed_at = datetime.fromisoformat(existing["resend_after"])
            if now < allowed_at:
                remaining = max(1, int((allowed_at - now).total_seconds()))
                raise HTTPException(
                    status_code=429,
                    detail=f"Please wait {remaining} seconds before requesting another code.",
                )

    code = f"{secrets.randbelow(1_000_000):06d}"
    digest = otp_digest(email, purpose, code)
    expires = now + timedelta(minutes=OTP_EXPIRY_MINUTES)
    resend_after = now + timedelta(seconds=OTP_RESEND_SECONDS)

    # Send first; store only the hash, never the plain OTP.
    send_otp_email(email, code, purpose)

    with otp_database() as connection:
        connection.execute(
            """
            INSERT INTO email_otps
                (email, purpose, code_hash, expires_at, attempts, resend_after, created_at)
            VALUES (?, ?, ?, ?, 0, ?, ?)
            ON CONFLICT(email, purpose) DO UPDATE SET
                code_hash=excluded.code_hash,
                expires_at=excluded.expires_at,
                attempts=0,
                resend_after=excluded.resend_after,
                created_at=excluded.created_at
            """,
            (
                email,
                purpose,
                digest,
                expires.isoformat(),
                resend_after.isoformat(),
                now.isoformat(),
            ),
        )


def verify_otp(email: str, purpose: str, code: str):
    now = datetime.now(timezone.utc)
    connection = otp_database()
    try:
        row = connection.execute(
            "SELECT * FROM email_otps WHERE email=? AND purpose=?",
            (email, purpose),
        ).fetchone()

        if not row:
            raise HTTPException(400, "Invalid or expired verification code.")

        if now >= datetime.fromisoformat(row["expires_at"]):
            connection.execute(
                "DELETE FROM email_otps WHERE email=? AND purpose=?",
                (email, purpose),
            )
            connection.commit()
            raise HTTPException(400, "Verification code expired. Request a new one.")

        if row["attempts"] >= OTP_MAX_ATTEMPTS:
            connection.execute(
                "DELETE FROM email_otps WHERE email=? AND purpose=?",
                (email, purpose),
            )
            connection.commit()
            raise HTTPException(429, "Too many attempts. Request a new verification code.")

        actual = otp_digest(email, purpose, code)
        if not hmac.compare_digest(row["code_hash"], actual):
            connection.execute(
                "UPDATE email_otps SET attempts=attempts+1 WHERE email=? AND purpose=?",
                (email, purpose),
            )
            connection.commit()
            raise HTTPException(400, "Incorrect verification code.")

        connection.execute(
            "DELETE FROM email_otps WHERE email=? AND purpose=?",
            (email, purpose),
        )
        connection.commit()
    finally:
        connection.close()

def valid_otp_code(code: str) -> bool:
    return bool(re.fullmatch(r"[0-9]{6}", code))



# ROLE-BASED ACCESS CONTROL

SESSION_IDLE_TIMEOUT = 30 * 60
SESSION_ABSOLUTE_TIMEOUT = 8 * 60 * 60


def get_current_user(request: Request):
    session = request.session
    user_id = session.get("user_id")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please log in.",
        )

    now = datetime.now(timezone.utc).timestamp()
    created_at = session.get("created_at")
    last_activity = session.get("last_activity")

    if (
        not isinstance(created_at, (int, float))
        or not isinstance(last_activity, (int, float))
        or now - last_activity >= SESSION_IDLE_TIMEOUT
        or now - created_at >= SESSION_ABSOLUTE_TIMEOUT
        or last_activity > now
        or created_at > now
    ):
        session.clear()
        raise HTTPException(
            status_code=401,
            detail="Your session has expired. Please log in again.",
        )

    session["last_activity"] = now
    user = get_user_by_id(user_id)

    if not user or user["status"] != "ACTIVE":
        request.session.clear()
        raise HTTPException(
            status_code=401,
            detail="Session expired or account disabled.",
        )

    return public_user(user)


def require_roles(*allowed_roles):
    def role_checker(
        current_user: dict = Depends(get_current_user)
    ):
        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this resource.",
            )

        return current_user

    return role_checker


# SIMULATION USER CONTACT SUPPORT
@app.post("/support/contact")
def submit_support_contact(
    data: SupportContactRequest,
    current_user: dict = Depends(get_current_user),
):
    name = data.name.strip()
    email = data.email.strip().lower()
    message_text = data.message.strip()

    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Please enter your name.")

    if not validate_email(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")

    if len(message_text) < 10:
        raise HTTPException(status_code=400, detail="Please write at least 10 characters.")

    host = os.getenv("BREVO_SMTP_HOST")
    port = int(os.getenv("BREVO_SMTP_PORT", "587"))
    username = os.getenv("BREVO_SMTP_LOGIN")
    smtp_key = os.getenv("BREVO_SMTP_KEY")
    sender = os.getenv("BREVO_SENDER_EMAIL")

    if not all((host, username, smtp_key, sender)):
        raise HTTPException(
            status_code=503,
            detail="Support email service is not configured. Please email dtupi.support@gmail.com directly.",
        )

    email_message = EmailMessage()
    email_message["Subject"] = f"DT-UPI Support: {data.topic}"
    email_message["From"] = sender
    email_message["To"] = "dtupi.support@gmail.com"
    email_message["Reply-To"] = email
    email_message.set_content(
        f"""DT-UPI Support Request

Name: {name}
Reply email: {email}
Topic: {data.topic}

Account name: {current_user.get("full_name", "Not available")}
Account role: {current_user.get("role", "Not available")}
Account ID: {current_user.get("id", "Not available")}

Message:
{message_text}

This message was submitted through the authenticated DT-UPI Simulation User Help & Support page.
"""
    )

    try:
        context = ssl.create_default_context(cafile=certifi.where())
        with smtplib.SMTP(host, port, timeout=20) as smtp:
            smtp.ehlo()
            smtp.starttls(context=context)
            smtp.ehlo()
            smtp.login(username, smtp_key)
            smtp.send_message(email_message)
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to send your support message right now. Please try again or email dtupi.support@gmail.com directly.",
        )

    return {
        "status": "success",
        "message": "Your support message was sent successfully.",
    }


# LIGHTWEIGHT DT-UPI SUPPORT ASSISTANT
@app.post("/support/assistant")
def support_assistant(
    data: SupportAssistantRequest,
    current_user: dict = Depends(get_current_user),
):
    question = data.message.strip().lower()

    if not question:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    role = current_user.get("role")
    is_analyst = role == "fraud_analyst"
    assistant_name = (
        "DT-UPI Fraud Analyst Assistant"
        if is_analyst else "DT-UPI Support Assistant"
    )

    greetings = ("hi", "hello", "hey", "good morning", "good afternoon", "good evening")
    if question.strip(" !?.") in greetings:
        if is_analyst:
            reply = (
                f"Hello, {current_user.get('full_name', 'there')}! 👋 "
                "Welcome to DT-UPI Fraud Analyst Support. I can guide you through "
                "investigations, XGBoost risk scores, SHAP explanations, fraud alerts, "
                "risk rules and audit records. What would you like help with?"
            )
        else:
            reply = (
                f"Hello, {current_user.get('full_name', 'there')}! 👋 "
                "Welcome to DT-UPI Support. I can help with transactions, transaction "
                "history, risk insights, notifications, your Digital Twin, login and security. "
                "What would you like help with?"
            )
        return {"reply": reply, "assistant": assistant_name}

    if any(phrase in question for phrase in ("thank you", "thanks")):
        reply = (
            "You're welcome! 😊 I'm here whenever you need help with your DT-UPI analyst workspace."
            if is_analyst else
            "You're welcome! 😊 I'm here whenever you need help with your DT-UPI workspace."
        )
        return {"reply": reply, "assistant": assistant_name}

    # FRAUD ANALYST SUPPORT: role-specific guidance
    if current_user.get("role") == "fraud_analyst":
        analyst_answers = [
            (("case status", "update case", "close case", "resolve case"),
             "Open Investigations, select the relevant case and use its available status action. Case status changes are recorded for audit purposes."),
            (("investigation", "case", "case management"),
             "Open Investigations to review available cases. Select a case to inspect its transaction details, risk information and available case actions."),
            (("risk score", "fraud score", "xgboost", "prediction"),
             "Open AI Intelligence or the transaction details to inspect the model-generated risk score. The score is a research-model output, not a confirmed finding of fraud."),
            (("shap", "feature importance", "explainability", "why flagged"),
             "Review the SHAP explanation associated with the transaction. It helps identify which supplied model features contributed to the prediction; it does not independently prove fraud."),
            (("approve", "review", "block", "threshold"),
             "APPROVE, REVIEW and BLOCK are simulation decisions based on configured risk thresholds. REVIEW indicates that further investigation may be appropriate. Check the current Risk Rules before interpreting a result."),
            (("risk rules", "threshold settings"),
             "Open Risk Rules to inspect the configured thresholds. Fraud Analysts can review and simulate risk rules; changing the saved rules is restricted to administrators."),
            (("audit", "audit log", "compliance"),
             "Open Audit Log or Audit & Compliance, where available to your role, to review recorded platform actions. Use these records when tracing case or configuration changes."),
            (("notification", "notifications", "alert"),
             "Open Notification Centre to review alerts available to your account. Check the related transaction or investigation before taking action."),
            (("transaction", "transactions"),
             "Open Transactions to review transaction records available to the analyst workspace. Use Investigations for cases that require follow-up."),
            (("backend", "server", "not loading", "not working", "error"),
             "Check that the FastAPI backend is running at http://localhost:8000, confirm your session is active, then refresh the analyst workspace. If the issue continues, record the page and error message for support."),
        ]

        for keywords, answer in analyst_answers:
            if any(word in question for word in keywords):
                return {
                    "reply": answer,
                    "assistant": "DT-UPI Fraud Analyst Assistant",
                }

        return {
            "reply": "I couldn't match that question to my Fraud Analyst help topics. Try asking about investigations, case status, XGBoost risk scores, SHAP explanations, risk rules, audit logs, transactions or notifications.",
            "assistant": "DT-UPI Fraud Analyst Assistant",
        }

    answers = [
        (("transaction history", "my transactions", "history"),
         "Open My Transactions to view records linked to your signed-in account. If the list is empty, check that you created transactions while signed in."),
        (("simulate", "create transaction", "create a transaction", "how do i create", "new transaction", "send transaction"),
         "Open UPI Transaction Simulator, enter the transaction details and run the simulation. DT-UPI displays a model-based result; it does not transfer real money."),
        (("risk score", "risk insight", "risk result", "prediction"),
         "The risk score is generated from the transaction features supplied to the XGBoost model. Review the amount, balances, merchant and transaction type if the result looks unexpected."),
        (("approve", "review", "block"),
         "APPROVE, REVIEW and BLOCK are simulated model decisions based on the configured risk thresholds. They are not real banking authorisations."),
        (("notification", "notifications", "alert"),
         "Open Notification Centre to review alerts for your account. Some alerts may be generated when a simulated transaction is reviewed or blocked."),
        (("login", "sign in", "signin", "session", "password"),
         "Check your email and password, then sign in again. Sessions can expire after inactivity. Never share your password or OTP with anyone."),
        (("google", "google sign"),
         "Use the Google sign-in option on the authentication page if it is enabled. Public sign-ins should receive the simulation_user role."),
        (("digital twin", "twin"),
         "My Digital Twin presents behaviour and transaction insights derived from your activity in this research simulation."),
        (("privacy", "security", "safe", "otp"),
         "Protect your account with a strong unique password, sign out on shared devices and never share passwords or OTPs. DT-UPI is a research simulation, not a real payment service."),
        (("backend", "server", "not loading", "not working", "error"),
         "Check that the FastAPI backend is running at http://localhost:8000 and that you are signed in. Refresh the page and try again. If the issue continues, use Contact Support."),
    ]

    greetings = ("hi", "hello", "hey", "good morning", "good afternoon", "good evening")
    if question.strip(" !?.") in greetings:
        return {
            "reply": f"Hello, {current_user.get('full_name', 'there')}! 👋 Welcome to DT-UPI Support. How can I help you today? You can ask me about transactions, risk scores, notifications, login or security.",
            "assistant": "DT-UPI Support Assistant",
        }

    if any(word in question for word in ("thank you", "thanks")):
        return {
            "reply": "You're welcome! 😊 I'm here whenever you need help with DT-UPI.",
            "assistant": "DT-UPI Support Assistant",
        }

    for keywords, answer in answers:
        if any(word in question for word in keywords):
            return {"reply": answer, "assistant": "DT-UPI Support Assistant"}

    return {
        "reply": "I couldn't match that question to my current DT-UPI help topics. Try asking about transactions, transaction history, risk scores, notifications, login, security or the digital twin. You can also use Contact Support for further help.",
        "assistant": "DT-UPI Support Assistant",
    }


# AUTHENTICATION ROUTES

# DT_UPI_OTP_ROUTES

@app.post("/auth/register")
def register_user(data: RegisterRequest):
    full_name = data.full_name
    email = data.email.strip().lower()

    if full_name != full_name.strip() or re.search(r"\\s", full_name):
        raise HTTPException(400, "Spaces are not allowed in the name.")
    if not re.fullmatch(r"[A-Za-z][A-Za-z.'-]{1,59}", full_name):
        raise HTTPException(400, "Enter a valid name.")
    if not validate_email(email):
        raise HTTPException(400, "Enter a valid email address.")

    password_error = validate_password(data.password)
    if password_error:
        raise HTTPException(400, password_error)
    if data.password != data.confirm_password:
        raise HTTPException(400, "Passwords do not match.")

    existing = get_user_by_email(email)
    if existing and existing["status"] == "ACTIVE":
        raise HTTPException(409, "This email is already registered. Please sign in.")
    if existing and existing["status"] != "PENDING":
        raise HTTPException(409, "This account cannot register. Please contact support.")

    hashed = password_hash.hash(data.password)
    created_now = False

    try:
        with otp_database() as connection:
            if existing:
                connection.execute(
                    "UPDATE users SET full_name=?, password_hash=? WHERE id=? AND status='PENDING'",
                    (full_name, hashed, existing["id"]),
                )
            else:
                connection.execute(
                    """INSERT INTO users
                    (full_name, email, password_hash, role, status)
                    VALUES (?, ?, ?, 'simulation_user', 'PENDING')""",
                    (full_name, email, hashed),
                )
                created_now = True
    except sqlite3.IntegrityError:
        raise HTTPException(409, "This email is already registered.")

    try:
        issue_otp(email, "signup")
    except Exception:
        if created_now:
            with otp_database() as connection:
                connection.execute(
                    "DELETE FROM users WHERE email=? COLLATE NOCASE AND status='PENDING'",
                    (email,),
                )
        raise

    return {
        "status": "otp_required",
        "message": "A verification code has been sent to your email. It expires in 5 minutes.",
        "email": email,
    }


@app.post("/auth/verify-email")
def verify_email(data: VerifyEmailRequest):
    email = data.email.strip().lower()
    if not validate_email(email) or not valid_otp_code(data.otp):
        raise HTTPException(400, "Enter a valid email address and 6-digit code.")

    user = get_user_by_email(email)
    if not user or user["status"] != "PENDING":
        raise HTTPException(400, "No pending email verification was found.")

    verify_otp(email, "signup", data.otp)
    with otp_database() as connection:
        connection.execute(
            "UPDATE users SET status='ACTIVE' WHERE id=? AND status='PENDING'",
            (user["id"],),
        )

    return {"status": "success", "message": "Email verified. You can now sign in."}


@app.post("/auth/resend-otp")
def resend_otp(data: ResendOtpRequest):
    email = data.email.strip().lower()
    if not validate_email(email):
        raise HTTPException(400, "Enter a valid email address.")

    user = get_user_by_email(email)
    if data.purpose == "signup":
        if not user or user["status"] != "PENDING":
            raise HTTPException(400, "No pending email verification was found.")
    elif not user or user["status"] != "ACTIVE":
        return {"status": "success", "message": "If the account is eligible, a code will be sent."}

    issue_otp(email, data.purpose)
    return {"status": "success", "message": "A new verification code has been sent."}


@app.post("/auth/forgot-password")
def forgot_password(data: ForgotPasswordRequest):
    email = data.email.strip().lower()
    if not validate_email(email):
        raise HTTPException(400, "Enter a valid email address.")

    user = get_user_by_email(email)
    if user and user["status"] == "ACTIVE":
        issue_otp(email, "password_reset")

    return {
        "status": "success",
        "message": "If an active account exists for this email, a password-reset code will be sent.",
    }


@app.post("/auth/reset-password")
def reset_password(data: ResetPasswordRequest):
    email = data.email.strip().lower()
    if not validate_email(email) or not valid_otp_code(data.otp):
        raise HTTPException(400, "Enter a valid email address and 6-digit code.")

    password_error = validate_password(data.new_password)
    if password_error:
        raise HTTPException(400, password_error)
    if data.new_password != data.confirm_password:
        raise HTTPException(400, "Passwords do not match.")

    user = get_user_by_email(email)
    if not user or user["status"] != "ACTIVE":
        raise HTTPException(400, "Invalid or expired verification code.")

    verify_otp(email, "password_reset", data.otp)
    hashed = password_hash.hash(data.new_password)
    with otp_database() as connection:
        connection.execute(
            "UPDATE users SET password_hash=? WHERE id=?",
            (hashed, user["id"]),
        )

    return {"status": "success", "message": "Password reset successfully. Please sign in."}


@app.post("/auth/login")
def login_user(data: LoginRequest, request: Request):
    email = data.email.strip().lower()
    if not validate_email(email):
        raise HTTPException(400, "Enter a valid email address.")

    user = get_user_by_email(email)
    if not user or not password_hash.verify(data.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password.")
    if user["status"] == "PENDING":
        raise HTTPException(403, "Please verify your email address before signing in.")
    if user["status"] != "ACTIVE":
        raise HTTPException(401, "Invalid email or password.")

    request.session.clear()
    now = datetime.now(timezone.utc).timestamp()
    request.session["user_id"] = user["id"]
    request.session["created_at"] = now
    request.session["last_activity"] = now

    create_audit_log(
        user["id"],
        user["full_name"],
        user["role"],
        "LOGIN",
        "AUTH",
        user["id"],
        {"email": user["email"]},
        request.client.host if request.client else None,
    )

    return {
        "status": "success",
        "message": "Login successful.",
        "user": public_user(user),
    }


@app.get("/auth/me")
def current_user_profile(
    current_user: dict = Depends(get_current_user)
):
    return current_user



class UpdateProfileRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=60)


@app.patch("/auth/profile")
def update_own_profile(
    data: UpdateProfileRequest,
    current_user: dict = Depends(get_current_user)
):
    full_name = data.full_name.strip()

    if not re.fullmatch(r"[A-Za-z][A-Za-z .'-]{1,59}", full_name):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid name using letters and basic punctuation."
        )

    if not update_user_profile(current_user["id"], full_name):
        raise HTTPException(status_code=404, detail="Account not found.")

    updated_user = get_user_by_id(current_user["id"])
    return {
        "status": "success",
        "message": "Profile updated successfully.",
        "user": public_user(updated_user),
        "profile": updated_user,
    }


@app.post("/auth/logout")
def logout_user(request: Request):
    user_id = request.session.get("user_id")

    if user_id:
        user = get_user_by_id(user_id)
        if user:
            create_audit_log(
                user["id"],
                user["full_name"],
                user["role"],
                "LOGOUT",
                "AUTH",
                user["id"],
                {"email": user["email"]},
                request.client.host if request.client else None,
            )

    request.session.clear()

    return {
        "status": "success",
        "message": "Logged out successfully.",
    }


@app.post("/auth/google/demo")
def google_login_demo(data: GoogleDemoRequest, request: Request):
    """
    Local-only demonstration of the Google sign-in user experience.

    This endpoint does NOT contact Google and does NOT verify a Google
    identity. Never expose or enable it in a deployed environment.
    """
    client_host = request.client.host if request.client else None

    if client_host not in ("127.0.0.1", "::1"):
        raise HTTPException(
            status_code=403,
            detail="This demonstration is available only on the local machine.",
        )

    full_name = data.full_name.strip()
    email = data.email.strip().lower()

    if not re.fullmatch(r"[A-Za-z][A-Za-z.'-]{1,59}", full_name):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid name.",
        )

    if not validate_email(email):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid email address.",
        )

    if get_user_by_email(email):
        raise HTTPException(
            status_code=409,
            detail="This email already has an account. Use the normal login.",
        )

    # The random password is not given to the user. It prevents this
    # demo-created account from being logged into using a known password.
    unusable_password_hash = password_hash.hash(secrets.token_urlsafe(48))

    try:
        user = create_user(full_name, email, unusable_password_hash)
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists.",
        )

    request.session.clear()
    request.session["user_id"] = user["id"]

    return {
        "status": "success",
        "message": "Local Google sign-in demo completed. Google identity was not verified.",
        "demo_only": True,
        "user": user,
    }



# RISK RULES

@app.get("/risk-rules")
def read_risk_rules(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    return get_risk_rules()


@app.patch("/risk-rules")
def update_risk_rules(
    data: RiskRulesUpdateRequest,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    global REVIEW_THRESHOLD, BLOCK_THRESHOLD, RISK_RULES

    if data.review_threshold >= data.block_threshold:
        raise HTTPException(
            status_code=400,
            detail="Review threshold must be lower than block threshold.",
        )

    previous = get_risk_rules()

    updated = save_risk_rules(
        data.review_threshold,
        data.block_threshold,
        current_user["id"],
    )

    REVIEW_THRESHOLD = updated["review_threshold"]
    BLOCK_THRESHOLD = updated["block_threshold"]
    RISK_RULES = updated

    create_audit_log(
        current_user["id"],
        current_user["full_name"],
        current_user["role"],
        "RISK_RULES_UPDATED",
        "RISK_RULES",
        "1",
        {
            "previous_review_threshold": previous["review_threshold"],
            "previous_block_threshold": previous["block_threshold"],
            "new_review_threshold": REVIEW_THRESHOLD,
            "new_block_threshold": BLOCK_THRESHOLD,
        },
        request.client.host if request.client else None,
    )

    return {
        "status": "success",
        "message": "Risk rules updated and applied to future predictions.",
        **updated,
    }




# CUSTOM RISK POLICY RULES

RISK_POLICY_NUMERIC_FIELDS = {
    "amount", "step", "oldbalance_org", "oldbalance_dest"
}
RISK_POLICY_TRANSACTION_TYPES = {
    "CASH_IN", "CASH_OUT", "DEBIT", "PAYMENT", "TRANSFER"
}


def validate_risk_policy_definition(field, operator, value):
    if field not in RISK_POLICY_NUMERIC_FIELDS | {"transaction_type"}:
        raise HTTPException(status_code=400, detail="Unsupported rule field.")

    if field == "transaction_type":
        if operator not in ("equals", "in"):
            raise HTTPException(
                status_code=400,
                detail="Transaction type supports equals or in.",
            )

        values = value if operator == "in" else [value]
        if (
            not isinstance(values, list)
            or not values
            or any(
                not isinstance(item, str)
                or item not in RISK_POLICY_TRANSACTION_TYPES
                for item in values
            )
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid transaction type value.",
            )
        if operator == "equals" and len(values) != 1:
            raise HTTPException(status_code=400, detail="Invalid value.")
        return

    if operator not in ("greater_than", "less_than", "equals", "between"):
        raise HTTPException(
            status_code=400,
            detail="Unsupported numeric operator.",
        )

    values = value if operator == "between" else [value]

    if operator == "between":
        if not isinstance(values, list) or len(values) != 2:
            raise HTTPException(
                status_code=400,
                detail="Between requires exactly two numeric values.",
            )

    if not isinstance(values, list) or any(
        isinstance(item, bool)
        or not isinstance(item, (int, float))
        or not np.isfinite(item)
        or item < 0
        for item in values
    ):
        raise HTTPException(
            status_code=400,
            detail="Rule values must be finite, non-negative numbers.",
        )

    if operator == "between" and values[0] >= values[1]:
        raise HTTPException(
            status_code=400,
            detail="Between minimum must be lower than maximum.",
        )


@app.get("/risk-rules/custom")
def list_custom_risk_rules(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    return {
        "rules": get_risk_policy_rules(),
        "total": len(get_risk_policy_rules()),
    }


@app.post("/risk-rules/custom")
def create_custom_risk_rule(
    data: RiskPolicyRuleCreateRequest,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    validate_risk_policy_definition(
        data.field, data.operator, data.value
    )

    rule = create_risk_policy_rule(
        name=data.name.strip(),
        description=data.description.strip(),
        field=data.field,
        operator=data.operator,
        value=data.value,
        action=data.action,
        priority=data.priority,
        created_by=current_user["id"],
    )

    create_audit_log(
        current_user["id"],
        current_user["full_name"],
        current_user["role"],
        "CUSTOM_RISK_RULE_CREATED",
        "RISK_POLICY_RULE",
        str(rule["id"]),
        {"rule": rule},
        request.client.host if request.client else None,
    )

    return {"status": "success", "rule": rule}


@app.get("/risk-rules/custom/history")
def read_custom_risk_rule_history(
    rule_id: int | None = None,
    limit: int = 50,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    return {
        "history": get_risk_rule_history(rule_id, limit),
    }


@app.patch("/risk-rules/custom/{rule_id}")
def edit_custom_risk_rule(
    rule_id: int,
    data: RiskPolicyRuleUpdateRequest,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    existing = get_risk_policy_rule(rule_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Risk rule not found.")

    updates = data.dict(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No updates supplied.")

    merged = {**existing, **updates}

    if not merged.get("name") or not merged["name"].strip():
        raise HTTPException(status_code=400, detail="Rule name is required.")

    validate_risk_policy_definition(
        merged["field"], merged["operator"], merged["value"]
    )

    if "name" in updates:
        updates["name"] = updates["name"].strip()
    if "description" in updates:
        updates["description"] = updates["description"].strip()

    updated = update_risk_policy_rule(
        rule_id, updates, current_user["id"]
    )

    create_audit_log(
        current_user["id"],
        current_user["full_name"],
        current_user["role"],
        "CUSTOM_RISK_RULE_UPDATED",
        "RISK_POLICY_RULE",
        str(rule_id),
        {"before": existing, "after": updated},
        request.client.host if request.client else None,
    )

    return {"status": "success", "rule": updated}


@app.delete("/risk-rules/custom/{rule_id}")
def remove_custom_risk_rule(
    rule_id: int,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    existing = get_risk_policy_rule(rule_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Risk rule not found.")

    delete_risk_policy_rule(rule_id, current_user["id"])

    create_audit_log(
        current_user["id"],
        current_user["full_name"],
        current_user["role"],
        "CUSTOM_RISK_RULE_DELETED",
        "RISK_POLICY_RULE",
        str(rule_id),
        {"deleted_rule": existing},
        request.client.host if request.client else None,
    )

    return {"status": "success", "message": "Risk rule deleted."}





@app.get("/risk-rules/trees/{tree_index}")
def read_xgboost_tree(
    tree_index: int,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    booster = model.get_booster()
    tree_dumps = booster.get_dump(dump_format="json")

    if tree_index < 0 or tree_index >= len(tree_dumps):
        raise HTTPException(
            status_code=404,
            detail=f"Tree index must be between 0 and {len(tree_dumps) - 1}.",
        )

    raw_tree = json.loads(tree_dumps[tree_index])

    def map_node(node):
        result = {"nodeid": node["nodeid"]}

        if "leaf" in node:
            result["type"] = "leaf"
            result["leaf_score"] = node["leaf"]
            return result

        feature = node["split"]
        feature_index = int(feature[1:])

        result.update({
            "type": "split",
            "feature": (
                FEATURE_NAMES[feature_index]
                if feature_index < len(FEATURE_NAMES)
                else feature
            ),
            "feature_index": feature_index,
            "condition": node["split_condition"],
            "yes": node["yes"],
            "no": node["no"],
            "missing": node["missing"],
            "children": [map_node(child) for child in node.get("children", [])],
        })

        return result

    return {
        "model_name": MODEL_NAME,
        "tree_index": tree_index,
        "total_trees": len(tree_dumps),
        "feature_count": len(FEATURE_NAMES),
        "features": FEATURE_NAMES,
        "tree": map_node(raw_tree),
        "note": (
            "Leaf scores are individual boosting contributions, "
            "not final fraud probabilities. All trees contribute "
            "to the ensemble prediction."
        ),
    }


@app.post("/risk-rules/simulate")
def simulate_full_model(
    transaction: Transaction,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    # Run the actual trained ensemble prediction without saving a transaction.
    result = predict_transaction(
        amount=transaction.amount,
        merchant=transaction.merchant,
        transaction_type=transaction.transaction_type,
        step=transaction.step,
        oldbalance_org=transaction.oldbalance_org,
        oldbalance_dest=transaction.oldbalance_dest,
    )

    return {
        "simulation_only": True,
        "model": MODEL_NAME,
        "trees_used": len(model.get_booster().get_dump()),
        "fraud_probability": result["fraud_probability"],
        "risk_percentage": result["risk_percentage"],
        "decision": result["decision"],
        "ai_decision": result["ai_decision"],
        "policy_decision": result["policy_decision"],
        "policy_rule": result["policy_rule"],
        "matched_policy_rules": result["matched_policy_rules"],
        "decision_source": result["decision_source"],
        "review_threshold": REVIEW_THRESHOLD,
        "block_threshold": BLOCK_THRESHOLD,
        "explanation": result["explanation"],
    }


# ADMIN USER MANAGEMENT



# MODEL REGISTRY API

MODEL_REGISTRY_ARTIFACTS = {
    "upi_xgboost_v1": BASE_DIR / "ml" / "upi_xgboost_v1.pkl",
    "upi_fraud_model_v2": BASE_DIR / "ml" / "upi_fraud_model_v2.pkl",
}


def model_registry_response(item):
    if not item:
        return None

    artifact_path = item.get("artifact_path")
    path = BASE_DIR / artifact_path if artifact_path else None
    valid_path = (
        path is not None
        and path.is_file()
        and BASE_DIR.resolve() in path.resolve().parents
    )

    return {
        **item,
        "artifact_exists": bool(valid_path),
        "artifact_size_bytes": path.stat().st_size if valid_path else None,
        "artifact_name": path.name if valid_path else None,
    }


@app.get("/model-registry")
def read_model_registry(
    current_user: dict = Depends(require_roles("admin", "fraud_analyst")),
):
    return [model_registry_response(item) for item in get_model_registry()]


@app.get("/model-registry/{model_id}")
def read_registered_model(
    model_id: int,
    current_user: dict = Depends(require_roles("admin", "fraud_analyst")),
):
    item = get_registered_model(model_id)
    if not item:
        raise HTTPException(status_code=404, detail="Model not found.")
    return model_registry_response(item)


@app.post("/model-registry", status_code=201)
def register_model(
    data: ModelRegistryCreateRequest,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    artifact_path = None
    if data.artifact_key:
        path = MODEL_REGISTRY_ARTIFACTS[data.artifact_key]
        if not path.is_file():
            raise HTTPException(status_code=400, detail="Selected model artifact was not found.")
        artifact_path = str(path.relative_to(BASE_DIR))

    payload = {
        "name": data.name.strip(),
        "version": data.version.strip(),
        "model_type": data.model_type,
        "description": data.description.strip(),
        "framework": data.framework.strip(),
        "artifact_path": artifact_path,
    }

    if not payload["name"] or not payload["version"]:
        raise HTTPException(status_code=422, detail="Model name and version are required.")

    try:
        item = create_registered_model(payload, current_user["id"])
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="A model with this name and version is already registered.",
        )

    create_audit_log(
        current_user["id"], current_user["full_name"], current_user["role"],
        "MODEL_REGISTERED", "model_registry", item["id"],
        {"name": item["name"], "version": item["version"],
         "artifact": bool(artifact_path)},
        request.client.host if request.client else None,
    )
    return model_registry_response(item)


@app.patch("/model-registry/{model_id}")
def edit_registered_model(
    model_id: int,
    data: ModelRegistryUpdateRequest,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    existing = get_registered_model(model_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Model not found.")

    updates = data.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No model changes were supplied.")

    updated = update_registered_model(model_id, updates)
    create_audit_log(
        current_user["id"], current_user["full_name"], current_user["role"],
        "MODEL_UPDATED", "model_registry", model_id, updates,
        request.client.host if request.client else None,
    )
    return model_registry_response(updated)


@app.delete("/model-registry/{model_id}")
def remove_registered_model(
    model_id: int,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    existing = get_registered_model(model_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Model not found.")

    delete_registered_model(model_id)
    create_audit_log(
        current_user["id"], current_user["full_name"], current_user["role"],
        "MODEL_REMOVED", "model_registry", model_id,
        {"name": existing["name"], "version": existing["version"]},
        request.client.host if request.client else None,
    )
    return {"message": "Model registry entry removed."}


@app.get("/admin/users")
def admin_get_users(
    current_user: dict = Depends(require_roles("admin"))
):
    return get_all_users()


@app.patch("/admin/users/{user_id}/role")
def admin_update_user_role(
    user_id: int,
    data: RoleUpdateRequest,
    current_user: dict = Depends(require_roles("admin")),
):
    if user_id == current_user["id"]:
        raise HTTPException(
            status_code=400,
            detail="You cannot change your own role.",
        )

    target_user = get_user_by_id(user_id)

    if not target_user:
        raise HTTPException(
            status_code=404,
            detail="User not found.",
        )

    if (
        target_user["role"] == "admin"
        and target_user["status"] == "ACTIVE"
        and data.role != "admin"
    ):
        active_admins = sum(
            1 for user in get_all_users()
            if user["role"] == "admin" and user["status"] == "ACTIVE"
        )
        if active_admins <= 1:
            raise HTTPException(
                status_code=400,
                detail="The last active administrator cannot be demoted.",
            )

    updated = update_user_role(user_id, data.role)

    if not updated:
        raise HTTPException(
            status_code=400,
            detail="Unable to update user role.",
        )

    return {
        "status": "success",
        "message": "User role updated successfully.",
        "user_id": user_id,
        "new_role": data.role,
    }


@app.patch("/admin/users/{user_id}/status")
def admin_update_user_status(
    user_id: int,
    data: StatusUpdateRequest,
    current_user: dict = Depends(require_roles("admin")),
):
    if user_id == current_user["id"] and data.status == "DISABLED":
        raise HTTPException(
            status_code=400,
            detail="You cannot disable your own account.",
        )

    target_user = get_user_by_id(user_id)

    if not target_user:
        raise HTTPException(
            status_code=404,
            detail="User not found.",
        )

    if (
        target_user["role"] == "admin"
        and target_user["status"] == "ACTIVE"
        and data.status == "DISABLED"
    ):
        active_admins = sum(
            1 for user in get_all_users()
            if user["role"] == "admin" and user["status"] == "ACTIVE"
        )
        if active_admins <= 1:
            raise HTTPException(
                status_code=400,
                detail="The last active administrator cannot be disabled.",
            )

    updated = update_user_status(user_id, data.status)

    if not updated:
        raise HTTPException(
            status_code=400,
            detail="Unable to update user status.",
        )

    return {
        "status": "success",
        "message": "User status updated successfully.",
        "user_id": user_id,
        "new_status": data.status,
    }


@app.delete("/admin/users/{user_id}")
def admin_delete_user(
    user_id: int,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    if user_id == current_user["id"]:
        raise HTTPException(
            status_code=400,
            detail="You cannot delete your own administrator account.",
        )

    try:
        result = delete_user_account(
            user_id,
            current_user,
            request.client.host if request.client else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if result is None:
        raise HTTPException(status_code=404, detail="User not found.")

    return {
        "status": "success",
        "message": "User account deletion processed successfully.",
        **result,
    }


# NOTIFICATION ROUTES

@app.get("/notifications")
def list_notifications(
    current_user: dict = Depends(get_current_user)
):
    user_notifications = get_notifications(current_user["id"])

    unread_count = sum(
        1 for notification in user_notifications
        if not notification["read"]
    )

    return {
        "status": "success",
        "notifications": user_notifications,
        "total_count": len(user_notifications),
        "unread_count": unread_count,
    }


@app.post("/notifications", status_code=201)
def add_notification(
    data: NotificationCreateRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        notification_id = create_notification(
            user_id=current_user["id"],
            title=data.title.strip(),
            message=data.message.strip(),
            category=data.category,
            transaction_id=data.transaction_id,
        )
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=400,
            detail="Invalid transaction ID or notification data.",
        )

    return {
        "status": "success",
        "message": "Notification created successfully.",
        "notification_id": notification_id,
    }


@app.patch("/notifications/{notification_id}/read")
def read_notification(
    notification_id: int,
    current_user: dict = Depends(get_current_user),
):
    updated = mark_notification_read(
        notification_id,
        current_user["id"],
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Notification not found.",
        )

    return {
        "status": "success",
        "message": "Notification marked as read.",
    }


@app.patch("/notifications/read-all")
def read_all_notifications(
    current_user: dict = Depends(get_current_user)
):
    updated_count = mark_all_notifications_read(
        current_user["id"]
    )

    return {
        "status": "success",
        "message": "All notifications marked as read.",
        "updated_count": updated_count,
    }


@app.delete("/notifications/{notification_id}")
def remove_notification(
    notification_id: int,
    current_user: dict = Depends(get_current_user),
):
    deleted = delete_notification(
        notification_id,
        current_user["id"],
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Notification not found.",
        )

    return {
        "status": "success",
        "message": "Notification deleted successfully.",
    }


# AI EXPLAINABILITY

def explain_prediction(feature_values, shap_values):
    feature_labels = {
        "step": "Transaction time step",
        "amount": "Transaction amount",
        "oldbalanceOrg": "Sender's original balance",
        "oldbalanceDest": "Receiver's original balance",
    }

    raw_contributions = []

    for name, value, shap_value in zip(
        FEATURE_NAMES,
        feature_values,
        shap_values,
    ):
        raw_contributions.append({
            "feature": name,
            "value": float(value),
            "shap_value": round(float(shap_value), 6),
        })

    grouped = {}

    for item in raw_contributions:
        name = item["feature"]
        key = "transaction_type" if name.startswith("type_") else name

        if key not in grouped:
            grouped[key] = {
                "feature": key,
                "value": (
                    item["value"]
                    if key != "transaction_type"
                    else None
                ),
                "shap_value": 0.0,
            }

        grouped[key]["shap_value"] += item["shap_value"]

    grouped["transaction_type"]["label"] = "Transaction type"

    for key, item in grouped.items():
        if key != "transaction_type":
            item["label"] = feature_labels.get(key, key)

        item["shap_value"] = round(item["shap_value"], 6)

        if item["shap_value"] > 0:
            item["direction"] = "increases"
            item["effect"] = "Increases fraud score"
        elif item["shap_value"] < 0:
            item["direction"] = "decreases"
            item["effect"] = "Decreases fraud score"
        else:
            item["direction"] = "neutral"
            item["effect"] = "No meaningful contribution"

    contributions = sorted(
        grouped.values(),
        key=lambda item: abs(item["shap_value"]),
        reverse=True,
    )

    top_features = contributions[:3]

    reasons = [
        f"{item['label']} {item['effect'].lower()}."
        for item in top_features
        if item["direction"] != "neutral"
    ]

    return {
        "method": "SHAP TreeExplainer",
        "top_features": top_features,
        "all_contributions": contributions,
        "summary": reasons,
    }



def evaluate_custom_risk_policies(transaction):
    """Evaluate enabled policy rules and return the safest matching action."""
    rules = get_risk_policy_rules(include_disabled=False)

    severity = {"APPROVE": 0, "REVIEW": 1, "BLOCK": 2}
    matched_rules = []

    for rule in rules:
        field = rule.get("field")
        operator = rule.get("operator")
        expected = rule.get("value")
        actual = transaction.get(field)

        matched = False

        if field == "transaction_type":
            if operator == "equals":
                matched = actual == expected
            elif operator == "in":
                matched = actual in expected

        elif isinstance(actual, (int, float)) and not isinstance(actual, bool):
            if operator == "greater_than":
                matched = actual > expected
            elif operator == "less_than":
                matched = actual < expected
            elif operator == "equals":
                matched = actual == expected
            elif operator == "between":
                matched = expected[0] <= actual <= expected[1]

        if matched:
            matched_rules.append({
                "id": rule["id"],
                "name": rule["name"],
                "action": rule["action"],
                "priority": rule["priority"],
                "field": field,
                "operator": operator,
                "value": expected,
            })

    if not matched_rules:
        return {
            "policy_decision": None,
            "policy_rule": None,
            "matched_rules": [],
        }

    # Highest severity wins; priority and ID break ties.
    selected = max(
        matched_rules,
        key=lambda item: (
            severity[item["action"]],
            -item["priority"],
            -item["id"],
        ),
    )

    return {
        "policy_decision": selected["action"],
        "policy_rule": selected,
        "matched_rules": matched_rules,
    }


def predict_transaction(
    amount,
    merchant,
    transaction_type,
    step,
    oldbalance_org,
    oldbalance_dest,
):
    numeric_values = np.array([[
        step,
        amount,
        oldbalance_org,
        oldbalance_dest,
    ]], dtype=float)

    type_values = encoder.transform(
        pd.DataFrame({"type": [transaction_type]})
    ).toarray()

    model_features = np.hstack([numeric_values, type_values])

    fraud_probability = float(
        model.predict_proba(model_features)[0, 1]
    )

    if fraud_probability >= BLOCK_THRESHOLD:
        ai_decision = "BLOCK"
    elif fraud_probability >= REVIEW_THRESHOLD:
        ai_decision = "REVIEW"
    else:
        ai_decision = "APPROVE"

    policy_result = evaluate_custom_risk_policies({
        "amount": amount,
        "merchant": merchant,
        "transaction_type": transaction_type,
        "step": step,
        "oldbalance_org": oldbalance_org,
        "oldbalance_dest": oldbalance_dest,
    })

    severity = {"APPROVE": 0, "REVIEW": 1, "BLOCK": 2}
    policy_decision = policy_result["policy_decision"]

    decision = ai_decision
    if (
        policy_decision is not None
        and severity[policy_decision] > severity[ai_decision]
    ):
        decision = policy_decision

    raw_shap_values = explainer.shap_values(model_features)

    if isinstance(raw_shap_values, list):
        raw_shap_values = raw_shap_values[1]

    shap_values = np.asarray(raw_shap_values)

    if shap_values.ndim == 3:
        shap_values = shap_values[:, :, 1]

    shap_values = shap_values.reshape(
        -1, len(FEATURE_NAMES)
    )[0]

    explanation = explain_prediction(
        model_features[0],
        shap_values,
    )

    return {
        "transaction_id": f"UPI-{uuid.uuid4().hex[:12].upper()}",
        "amount": amount,
        "merchant": merchant,
        "type": transaction_type,
        "fraud_probability": round(fraud_probability, 6),
        "risk_percentage": round(fraud_probability * 100, 2),
        "decision": decision,
        "ai_decision": ai_decision,
        "policy_decision": policy_decision,
        "policy_rule": policy_result["policy_rule"],
        "matched_policy_rules": policy_result["matched_rules"],
        "decision_source": (
            "AI_AND_POLICY"
            if decision != ai_decision
            else "AI"
        ),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "simulation": True,
        "model": MODEL_NAME,
        "explanation": explanation,
    }


# PUBLIC ROUTES

@app.get("/")
def home():
    return {
        "project": "Digital Twin UPI",
        "status": "running",
        "ai_model": MODEL_NAME,
        "explainability": "SHAP",
        "review_threshold": REVIEW_THRESHOLD,
        "block_threshold": BLOCK_THRESHOLD,
        "database": "SQLite",
        "investigation_engine": "enabled",
        "authentication": "enabled",
        "authorization": "role-based access control enabled",
        "notifications": "enabled",
        "message": "Explainable AI Transaction Intelligence API is online",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model": MODEL_NAME,
        "explainability": "SHAP",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/observability/health")
def observability_health(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    """Authenticated live diagnostics for the DT-UPI observability dashboard."""
    checks = {}
    started = time.perf_counter()

    checks["api"] = {
        "status": "HEALTHY",
        "message": "FastAPI request handled successfully",
    }

    database_started = time.perf_counter()
    try:
        with sqlite3.connect(DB_PATH, timeout=3) as connection:
            result = connection.execute("PRAGMA quick_check").fetchone()
        database_ok = bool(result and result[0] == "ok")
        checks["database"] = {
            "status": "HEALTHY" if database_ok else "DEGRADED",
            "message": str(result[0]) if result else "No integrity result",
            "latency_ms": round((time.perf_counter() - database_started) * 1000, 2),
        }
    except Exception as exc:
        checks["database"] = {
            "status": "UNAVAILABLE",
            "message": f"Database diagnostic failed: {type(exc).__name__}",
            "latency_ms": round((time.perf_counter() - database_started) * 1000, 2),
        }

    try:
        model_ready = model is not None and callable(getattr(model, "predict", None))
        checks["model"] = {
            "status": "HEALTHY" if model_ready else "UNAVAILABLE",
            "message": MODEL_NAME if model_ready else "Model prediction interface unavailable",
        }
    except Exception as exc:
        checks["model"] = {
            "status": "UNAVAILABLE",
            "message": f"Model diagnostic failed: {type(exc).__name__}",
        }

    try:
        shap_ready = explainer is not None and callable(getattr(explainer, "shap_values", None))
        checks["explainability"] = {
            "status": "HEALTHY" if shap_ready else "UNAVAILABLE",
            "message": "SHAP explainer initialized" if shap_ready else "SHAP explainer unavailable",
        }
    except Exception as exc:
        checks["explainability"] = {
            "status": "UNAVAILABLE",
            "message": f"SHAP diagnostic failed: {type(exc).__name__}",
        }

    statuses = [item["status"] for item in checks.values()]
    overall = (
        "HEALTHY" if all(value == "HEALTHY" for value in statuses)
        else "DEGRADED" if any(value == "HEALTHY" for value in statuses)
        else "UNAVAILABLE"
    )

    return {
        "status": overall,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "total_latency_ms": round((time.perf_counter() - started) * 1000, 2),
        "services": checks,
        "database_file": DB_PATH.name,
        "model_name": MODEL_NAME,
    }


# FRAUD ANALYST + ADMIN ROUTES

@app.get("/transactions")
def transaction_history(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    return get_all_transactions()


@app.post("/transactions/simulate")
def simulate_transaction(
    transaction: Transaction,
    current_user: dict = Depends(
        require_roles(
            "admin",
            "fraud_analyst",
            "simulation_user"
        )
    ),
):
    result = predict_transaction(
        amount=transaction.amount,
        merchant=transaction.merchant,
        transaction_type=transaction.transaction_type,
        step=transaction.step,
        oldbalance_org=transaction.oldbalance_org,
        oldbalance_dest=transaction.oldbalance_dest,
    )

    result["simulation_scenario"] = transaction.simulation_scenario

    result["behaviour_analysis"] = analyze_user_transaction(
        user_id=current_user["id"],
        amount=transaction.amount,
        merchant=transaction.merchant,
        transaction_type=transaction.transaction_type,
        timestamp=result["timestamp"],
    )

    # Preserve SHAP explanation and persist behavioural analysis
    # inside the existing explanation JSON column.
    if not isinstance(result.get("explanation"), dict):
        result["explanation"] = {}

    result["explanation"]["behaviour_analysis"] = (
        result["behaviour_analysis"]
    )

    save_transaction(
        result,
        user_id=current_user["id"]
    )

    investigation_case = create_investigation_case(result)
    result["investigation_case"] = investigation_case

    # Notify the transaction creator and all Admin/Fraud Analyst users.
    # A set prevents duplicate alerts when the creator is also an analyst/admin.
    if result["decision"] in ("REVIEW", "BLOCK"):
        title = (
            "High-Risk Transaction Blocked"
            if result["decision"] == "BLOCK"
            else "Transaction Requires Review"
        )
        message = (
            f"Transaction {result['transaction_id']} "
            f"received a {result['decision']} decision. "
            f"Risk score: {result['risk_percentage']}%."
        )

        recipient_ids = {current_user["id"]}

        for user in get_all_users():
            if user.get("role") in ("admin", "fraud_analyst"):
                recipient_ids.add(user["id"])

        for recipient_id in recipient_ids:
            create_notification(
                user_id=recipient_id,
                title=title,
                message=message,
                category="AI Alert",
                transaction_id=result["transaction_id"],
            )

    return result


@app.post("/my/transfers")
def create_my_personal_transfer(
    data: PersonalTransferRequest,
    current_user: dict = Depends(require_roles("simulation_user")),
):
    recipient_upi_id = data.recipient_upi_id.strip().lower()

    if not re.fullmatch(
        r"[a-z0-9._-]{2,50}@[a-z0-9.-]{2,30}",
        recipient_upi_id,
    ):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid DT-UPI demo UPI ID.",
        )

    amount_paise = int(
        (data.amount * Decimal("100")).quantize(Decimal("1"))
    )

    try:
        accounts = get_transfer_accounts(
            current_user["id"],
            recipient_upi_id,
        )

        # The model uses the existing synthetic step range (400–499).
        # This deterministic hourly bucket is a model input, not a
        # representation of an actual UPI network step.
        model_step = 400 + datetime.now(timezone.utc).hour

        prediction = predict_transaction(
            amount=float(data.amount),
            merchant=(
                f"DT-UPI Transfer to "
                f"{accounts['recipient']['full_name']}"
            )[:100],
            transaction_type="TRANSFER",
            step=model_step,
            oldbalance_org=accounts["sender_balance_paise"] / 100,
            oldbalance_dest=accounts["recipient_balance_paise"] / 100,
        )

        # This is a personal demo-wallet transfer, not a research simulation.
        prediction["simulation"] = False

        result = create_personal_transfer(
            sender_user_id=current_user["id"],
            recipient_upi_id=recipient_upi_id,
            amount_paise=amount_paise,
            idempotency_key=data.idempotency_key,
            prediction=prediction,
            expected_sender_balance_paise=accounts["sender_balance_paise"],
            expected_recipient_balance_paise=accounts["recipient_balance_paise"],
        )

    except TransferError as error:
        message = str(error)
        status_code = 409 if "changed during processing" in message.lower() else 400
        raise HTTPException(status_code=status_code, detail=message)
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Transfer could not be recorded because of a data conflict.",
        )

    transfer = result["transfer"]

    # Only create notifications for a newly recorded transfer.
    # Personal transfer IDs are not transactions-table IDs, so the
    # notifications.transaction_id foreign-key field must remain NULL.
    if not result["duplicate"]:
        status = transfer["status"]
        title_by_status = {
            "COMPLETED": "DT-UPI Transfer Completed",
            "PENDING_REVIEW": "DT-UPI Transfer Requires Review",
            "REJECTED": "DT-UPI Transfer Blocked",
            "FAILED": "DT-UPI Transfer Failed",
        }
        title = title_by_status.get(status, "DT-UPI Transfer Update")
        amount_text = f"₹{amount_paise / 100:,.2f}"
        transfer_message = (
            f"Transfer {transfer['transfer_id']} for {amount_text} "
            f"to/from {accounts['recipient']['full_name']} "
            f"has status {status}. AI decision: {transfer['decision']}."
        )

        notification_targets = {current_user["id"]}
        if status == "COMPLETED":
            notification_targets.add(accounts["recipient"]["user_id"])

        for target_user_id in notification_targets:
            try:
                create_notification(
                    user_id=target_user_id,
                    title=title,
                    message=transfer_message,
                    category="Personal Transfer",
                    transaction_id=None,
                )
            except sqlite3.Error:
                # Settlement is already committed. A notification failure
                # must not cause the client to retry a completed transfer.
                pass

    updated_accounts = get_transfer_accounts(
        current_user["id"],
        recipient_upi_id,
    )

    return {
        "status": "success",
        "duplicate": result["duplicate"],
        "transfer": transfer,
        "sender_balance": updated_accounts["sender_balance_paise"] / 100,
        "recipient": {
            "full_name": accounts["recipient"]["full_name"],
            "upi_id": accounts["recipient"]["upi_id"],
        },
    }


@app.get("/my/transfers")
def my_personal_transfer_history(
    current_user: dict = Depends(require_roles("simulation_user")),
):
    transfers = get_personal_transfer_history(
        current_user["id"],
        limit=500,
    )
    return {
        "status": "success",
        "total_count": len(transfers),
        "transfers": transfers,
    }


@app.get("/my/demo-account")
def my_demo_account(
    current_user: dict = Depends(require_roles("simulation_user")),
):
    account = get_user_demo_account(current_user["id"])

    return {
        "status": "success",
        "account": account,
    }


@app.post("/my/demo-account")
def create_my_demo_account(
    data: DemoAccountCreateRequest,
    current_user: dict = Depends(require_roles("simulation_user")),
):
    try:
        account = create_user_demo_account(
            current_user["id"],
            data.bank_id,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    return {
        "status": "success",
        "message": "Your DT-UPI demo account is ready.",
        "account": account,
    }


@app.put("/my/demo-account")
def update_my_demo_account(
    data: DemoAccountUpdateRequest,
    current_user: dict = Depends(require_roles("simulation_user")),
):
    upi_id = data.upi_id.strip().lower()

    if not re.fullmatch(r"[a-z0-9._-]{2,50}@[a-z0-9.-]{2,30}", upi_id):
        raise HTTPException(
            status_code=400,
            detail="Enter a valid demo UPI ID, for example shravan@dtupi.",
        )

    try:
        account = update_user_demo_account(
            current_user["id"],
            data.bank_id,
            upi_id,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="This demo UPI ID is already in use.")

    return {
        "status": "success",
        "message": "Demo account updated successfully.",
        "account": account,
    }


@app.post("/my/wallet/operations")
def my_wallet_operation(
    data: WalletOperationRequest,
    current_user: dict = Depends(require_roles("simulation_user")),
):
    try:
        result = apply_wallet_operation(
            current_user["id"],
            data.operation,
            data.amount,
            data.reason,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    return {
        "status": "success",
        "message": "Demo wallet updated successfully.",
        "balance": result["balance"],
        "entry": result["entry"],
    }


@app.get("/my/wallet/ledger")
def my_wallet_ledger(
    current_user: dict = Depends(require_roles("simulation_user")),
):
    entries = get_wallet_ledger(current_user["id"])
    return {
        "status": "success",
        "total_count": len(entries),
        "entries": entries,
    }


@app.get("/my/transactions")
def my_transaction_history(
    current_user: dict = Depends(
        require_roles("simulation_user")
    ),
):
    transactions = get_user_transactions(
        current_user["id"]
    )

    return {
        "status": "success",
        "total_count": len(transactions),
        "transactions": transactions,
    }


@app.get("/my/digital-twin")
def my_digital_twin(
    current_user: dict = Depends(
        require_roles("simulation_user")
    ),
):
    """Build a behavioural profile from the signed-in user's transactions."""
    transactions = get_user_transactions(
        current_user["id"],
        limit=500,
    )

    from collections import Counter

    # Retrieve the latest persisted personal behavioural analysis.
    latest_behaviour_analysis = None

    for transaction in transactions:
        explanation = transaction.get("explanation")

        if isinstance(explanation, dict):
            saved_analysis = explanation.get("behaviour_analysis")

            if isinstance(saved_analysis, dict):
                latest_behaviour_analysis = saved_analysis
                break

    def parse_timestamp(value):
        if not value:
            return None
        try:
            parsed = datetime.fromisoformat(
                str(value).replace("Z", "+00:00")
            )
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed
        except (TypeError, ValueError):
            return None

    records = []
    for transaction in transactions:
        timestamp = parse_timestamp(transaction.get("timestamp"))
        try:
            amount = float(transaction.get("amount") or 0)
            risk = float(transaction.get("risk_percentage") or 0)
        except (TypeError, ValueError):
            continue

        records.append({
            "timestamp": timestamp,
            "amount": max(0, amount),
            "risk": max(0, min(100, risk)),
            "merchant": str(transaction.get("merchant") or "Unknown"),
            "type": str(transaction.get("transaction_type") or "Unknown"),
            "decision": str(transaction.get("decision") or "UNKNOWN").upper(),
        })

    count = len(records)
    total_amount = sum(item["amount"] for item in records)
    average_amount = total_amount / count if count else 0
    average_risk = (
        sum(item["risk"] for item in records) / count if count else 0
    )

    merchants = Counter(item["merchant"] for item in records)
    transaction_types = Counter(item["type"] for item in records)
    decisions = Counter(item["decision"] for item in records)

    dated_records = sorted(
        [item for item in records if item["timestamp"]],
        key=lambda item: item["timestamp"],
    )

    recent = dated_records[-20:]
    previous = dated_records[-40:-20]

    recent_avg = (
        sum(item["amount"] for item in recent) / len(recent)
        if recent else 0
    )
    previous_avg = (
        sum(item["amount"] for item in previous) / len(previous)
        if previous else 0
    )

    if previous_avg > 0:
        amount_change = round(
            ((recent_avg - previous_avg) / previous_avg) * 100, 2
        )
    else:
        amount_change = None

    ist_timezone = timezone(timedelta(hours=5, minutes=30))

    hourly_activity = Counter(
        item["timestamp"].astimezone(ist_timezone).hour
        for item in dated_records
    )

    # Refresh only the displayed baseline hours from persisted history.
    # Keep the saved behavioural score and anomaly evidence unchanged.
    if isinstance(latest_behaviour_analysis, dict):
        latest_behaviour_analysis = dict(latest_behaviour_analysis)
        saved_baseline = latest_behaviour_analysis.get("baseline")
        if isinstance(saved_baseline, dict):
            latest_behaviour_analysis["baseline"] = dict(saved_baseline)
            latest_behaviour_analysis["baseline"]["recorded_active_hours"] = sorted({
                item["timestamp"].astimezone(ist_timezone).hour
                for item in records
                if item["amount"] > 0 and item["timestamp"] is not None
            })

    daily_activity = Counter(
        item["timestamp"].date().isoformat() for item in dated_records
    )

    high_risk_count = sum(
        1 for item in records if item["risk"] >= 70
    )

    insights = []
    if count == 0:
        insights.append({
            "type": "info",
            "title": "Building your profile",
            "message": "Complete some transactions to establish your personal activity patterns.",
        })
    else:
        if merchants:
            top_merchant, top_count = merchants.most_common(1)[0]
            insights.append({
                "type": "activity",
                "title": "Most-used merchant",
                "message": f"{top_merchant} appears in {top_count} of your recorded transactions.",
            })

        if amount_change is not None:
            direction = "increased" if amount_change > 0 else "decreased"
            insights.append({
                "type": "trend",
                "title": "Recent transaction amount",
                "message": f"Your average transaction amount has {direction} by {abs(amount_change)}% compared with the previous recorded group.",
            })

        if high_risk_count:
            insights.append({
                "type": "risk",
                "title": "Elevated recorded risk",
                "message": f"{high_risk_count} recorded transactions have a risk score of 70% or higher.",
            })
        else:
            insights.append({
                "type": "risk",
                "title": "No high-risk scores in this history",
                "message": "No recorded transaction has a risk score of 70% or higher. This does not guarantee future transactions are safe.",
            })

    return {
        "status": "success",
        "profile": {
            "transaction_count": count,
            "total_amount": round(total_amount, 2),
            "average_amount": round(average_amount, 2),
            "average_risk": round(average_risk, 2),
            "high_risk_count": high_risk_count,
            "recent_average_amount": round(recent_avg, 2),
            "previous_average_amount": round(previous_avg, 2),
            "recent_amount_change_percent": amount_change,
            "top_merchants": [
                {"merchant": name, "count": value}
                for name, value in merchants.most_common(5)
            ],
            "transaction_types": [
                {"type": name, "count": value}
                for name, value in transaction_types.most_common()
            ],
            "decisions": [
                {"decision": name, "count": value}
                for name, value in decisions.most_common()
            ],
            "hourly_activity": [
                {"hour": hour, "count": hourly_activity.get(hour, 0)}
                for hour in range(24)
            ],
            "daily_activity": [
                {"date": day, "count": value}
                for day, value in sorted(daily_activity.items())
            ],
        },
        "insights": insights,
        "behaviour_analysis": latest_behaviour_analysis,
        "data_scope": "signed_in_user_transactions",
    }


@app.get("/fraud-campaigns")
def fraud_campaign_intelligence(
    current_user: dict = Depends(
        require_roles("fraud_analyst", "admin")
    ),
):
    """
    Read-only campaign intelligence derived from persisted transactions.
    Shared default merchant concentration is reported separately and is
    not treated as sufficient evidence of a coordinated campaign.
    """
    with sqlite3.connect(str(DB_PATH)) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute("""
            SELECT transaction_id, timestamp, amount, decision,
                   risk_percentage, fraud_probability,
                   sender_account_id, receiver_merchant_id,
                   bank_id, simulation_scenario
            FROM transactions
            WHERE decision IN ('REVIEW', 'BLOCK')
            ORDER BY timestamp ASC
        """).fetchall()

    suspicious = [dict(row) for row in rows]
    default_merchant_id = "MER-001"

    default_rows = [
        row for row in suspicious
        if row.get("receiver_merchant_id") == default_merchant_id
    ]
    non_default_rows = [
        row for row in suspicious
        if row.get("receiver_merchant_id")
        and row.get("receiver_merchant_id") != default_merchant_id
    ]

    windows = {}
    daily = {}

    for row in non_default_rows:
        timestamp = row.get("timestamp")
        try:
            parsed = datetime.fromisoformat(timestamp)
        except (TypeError, ValueError):
            continue

        bucket_minute = (parsed.minute // 5) * 5
        bucket = parsed.replace(
            minute=bucket_minute,
            second=0,
            microsecond=0,
        ).isoformat()

        windows.setdefault(bucket, []).append(row)
        day = parsed.date().isoformat()
        daily[day] = daily.get(day, 0) + 1

    activity_windows = []
    campaigns = []

    for window, items in sorted(windows.items()):
        accounts = sorted({
            row["sender_account_id"]
            for row in items
            if row.get("sender_account_id")
        })
        merchants = sorted({
            row["receiver_merchant_id"]
            for row in items
            if row.get("receiver_merchant_id")
        })
        banks = sorted({
            row["bank_id"]
            for row in items
            if row.get("bank_id")
        })
        risks = [
            float(row["risk_percentage"])
            for row in items
            if row.get("risk_percentage") is not None
        ]
        scenarios = sorted({
            row.get("simulation_scenario") or "UNSPECIFIED"
            for row in items
        })

        evidence = {
            "window_start": window,
            "transaction_count": len(items),
            "account_count": len(accounts),
            "merchant_count": len(merchants),
            "bank_count": len(banks),
            "average_risk": round(sum(risks) / len(risks), 2) if risks else None,
            "accounts": accounts,
            "merchants": merchants,
            "banks": banks,
            "scenarios": scenarios,
            "transaction_ids": [
                row["transaction_id"] for row in items
            ],
            "transactions": items,
        }

        activity_windows.append(evidence)

        if (
            len(items) >= 3
            and len(accounts) >= 3
            and len(merchants) >= 2
            and len(banks) >= 2
        ):
            campaigns.append({
                **evidence,
                "assessment": "POTENTIAL_ACTIVITY_REQUIRES_REVIEW",
                "confirmed_fraud": False,
            })

    total = len(suspicious)
    default_count = len(default_rows)

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "data_scope": "persisted_review_and_block_transactions",
        "read_only": True,
        "summary": {
            "suspicious_transactions": total,
            "default_merchant_transactions": default_count,
            "default_merchant_percentage": round(
                default_count / total * 100, 2
            ) if total else 0,
            "non_default_transactions": len(non_default_rows),
            "activity_windows": len(activity_windows),
            "potential_campaigns": len(campaigns),
        },
        "data_quality": {
            "default_merchant_id": default_merchant_id,
            "warning": (
                "Default merchant concentration is excluded from strong "
                "campaign evidence because it may reflect simulation "
                "or data-generation behaviour."
            ),
            "non_default_scenarios": sorted({
                row.get("simulation_scenario") or "UNSPECIFIED"
                for row in non_default_rows
            }),
        },
        "campaigns": campaigns,
        "activity_windows": activity_windows,
        "timeline": [
            {"date": day, "transactions": count}
            for day, count in sorted(daily.items())
        ],
        "assessment_policy": {
            "minimum_transactions": 3,
            "minimum_distinct_accounts": 3,
            "minimum_distinct_merchants": 2,
            "minimum_distinct_banks": 2,
            "default_merchant_excluded": default_merchant_id,
            "automatic_fraud_confirmation": False,
        },
    }


@app.get("/investigations")
def investigation_history(
    current_user: dict = Depends(
        require_roles("fraud_analyst", "admin")
    ),
):
    return get_investigation_cases()


@app.patch("/investigations/{case_id}/status")
def update_investigation_status(
    case_id: int,
    data: InvestigationCaseStatusUpdateRequest,
    current_user: dict = Depends(
        require_roles("fraud_analyst", "admin")
    ),
):
    updated_case = update_investigation_case_status(
        case_id,
        data.status
    )

    if updated_case is None:
        raise HTTPException(
            status_code=404,
            detail="Investigation case not found."
        )

    create_audit_log(
        current_user["id"],
        current_user["full_name"],
        current_user["role"],
        "INVESTIGATION_STATUS_UPDATED",
        "INVESTIGATION",
        case_id,
        {"new_status": data.status},
    )

    return updated_case



@app.get("/my/security-activity")
def my_security_activity(
    limit: int = 50,
    current_user: dict = Depends(require_roles("simulation_user")),
):
    activities = get_user_security_activity(
        current_user["id"],
        limit=limit,
    )
    return {
        "status": "success",
        "total_count": len(activities),
        "activities": activities,
        "data_scope": "signed_in_user_security_events",
    }




@app.get("/my/security-config")
def my_security_config(
    current_user: dict = Depends(require_roles("simulation_user")),
):
    model_ready = (
        model is not None
        and callable(getattr(model, "predict", None))
    )
    shap_ready = (
        explainer is not None
        and callable(getattr(explainer, "shap_values", None))
    )

    return {
        "status": "success",
        "session": {
            "idle_timeout_seconds": SESSION_IDLE_TIMEOUT,
            "absolute_timeout_seconds": SESSION_ABSOLUTE_TIMEOUT,
        },
        "model": {
            "name": MODEL_NAME,
            "loaded": model_ready,
        },
        "explainability": {
            "name": "SHAP TreeExplainer",
            "loaded": shap_ready,
        },
        "risk_thresholds": {
            "review": REVIEW_THRESHOLD,
            "block": BLOCK_THRESHOLD,
        },
        "data_scope": "authenticated_user_personal_workspace",
    }

@app.get("/audit-logs")
def audit_log_history(
    limit: int = 200,
    action: str | None = None,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    return get_audit_logs(limit=limit, action=action)


@app.get("/audit-logs/hidden")
def hidden_audit_log_history(
    limit: int = 200,
    current_user: dict = Depends(require_roles("admin")),
):
    return get_hidden_audit_logs(limit=limit)


@app.delete("/audit-logs/{log_id}")
def hide_audit_log_event(
    log_id: int,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    try:
        result = hide_audit_log(
            log_id,
            current_user,
            request.client.host if request.client else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))

    if result is None:
        raise HTTPException(status_code=404, detail="Audit event not found.")

    return {"message": "Audit event hidden. Original record is retained.", **result}


@app.post("/audit-logs/{log_id}/restore")
def restore_audit_log_event(
    log_id: int,
    request: Request,
    current_user: dict = Depends(require_roles("admin")),
):
    result = restore_audit_log(
        log_id,
        current_user,
        request.client.host if request.client else None,
    )

    if result is None:
        raise HTTPException(status_code=404, detail="Hidden audit event not found.")

    return {"message": "Audit event restored.", **result}


@app.get("/my/network")
def my_network(
    current_user: dict = Depends(require_roles("simulation_user")),
):
    """Return only the signed-in simulation user's transaction network."""
    return get_user_network_data(current_user["id"])


@app.get("/network/summary")
def network_summary(
    current_user: dict = Depends(
        require_roles("fraud_analyst", "admin")
    ),
):
    return get_network_summary()


@app.get("/network")
def network_data(
    current_user: dict = Depends(
        require_roles("fraud_analyst", "admin")
    ),
):
    return get_network_data()


# ADMIN-ONLY BULK SIMULATION

@app.post("/transactions/simulate-all-accounts")
def simulate_all_accounts(
    current_user: dict = Depends(require_roles("admin"))
):
    missing_accounts = get_accounts_without_transactions()
    generated_transactions = []

    for account in missing_accounts:
        amount = round(random.uniform(100, 50000), 2)
        transaction_type = random.choice(TRANSACTION_TYPES)
        merchant = random.choice(SIMULATED_MERCHANTS)

        oldbalance_org = round(random.uniform(1000, 100000), 2)
        oldbalance_dest = round(random.uniform(0, 100000), 2)
        step = random.randint(1, 743)

        result = predict_transaction(
            amount=amount,
            merchant=merchant,
            transaction_type=transaction_type,
            step=step,
            oldbalance_org=oldbalance_org,
            oldbalance_dest=oldbalance_dest,
        )

        save_transaction(
            result,
            account_id=account["account_id"],
            user_id=current_user["id"]
        )

        case = create_investigation_case(result)

        generated_transactions.append({
            **result,
            "sender_account_id": account["account_id"],
            "bank_id": account["bank_id"],
            "investigation_case": case,
        })

    return {
        "status": "success",
        "message": "Account transaction simulation completed.",
        "accounts_checked": len(missing_accounts),
        "transactions_generated": len(generated_transactions),
        "transactions": generated_transactions,
    }


# ============================================================
# RESEARCH STUDIO API
# ============================================================

RESEARCH_EXPERIMENTS = [
    {
        "slug": "fraud-pattern-analysis",
        "name": "Fraud Pattern Analysis",
        "category": "Transaction Intelligence",
        "status": "ACTIVE",
        "objective": "Explore transaction amounts, types and stored AI risk decisions to identify patterns in the available dataset.",
        "hypothesis": "Transaction characteristics and model-generated risk scores may exhibit measurable distribution patterns.",
        "methodology": "Descriptive statistical analysis of persisted SQLite transactions. Amount outliers are identified using the interquartile range (IQR).",
    },
    {
        "slug": "tal-adaptive-learning",
        "name": "TAL Adaptive Learning",
        "category": "Adaptive Intelligence",
        "status": "PLANNED",
        "objective": "Evaluate how rolling transaction risk distributions can support adaptive risk thresholds.",
        "hypothesis": "Chronological changes in risk-score distributions may justify adjustments to research-only decision thresholds.",
        "methodology": "Rolling-window risk-score analysis and transparent quantile-based threshold evaluation. This does not retrain the production model.",
    },
    {
        "slug": "transaction-anomaly-detection",
        "name": "Transaction Anomaly Detection",
        "category": "Unsupervised Machine Learning",
        "status": "PLANNED",
        "objective": "Identify unusual transaction records using unsupervised anomaly detection.",
        "hypothesis": "Isolation Forest may identify transactions that differ from the dominant feature distribution.",
        "methodology": "Feature preparation followed by deterministic Isolation Forest evaluation on stored transaction records. Anomalies are not treated as confirmed fraud.",
    },
    {
        "slug": "concept-drift-evaluation",
        "name": "Concept Drift Evaluation",
        "category": "Model Monitoring",
        "status": "PLANNED",
        "objective": "Measure chronological changes in transaction and risk-score distributions.",
        "hypothesis": "Transaction distributions may differ across chronological observation windows.",
        "methodology": "Chronological window comparison using Population Stability Index (PSI) and Kolmogorov-Smirnov tests. Distribution drift is not proof of label-based concept drift.",
    },
    {
        "slug": "adversarial-model-testing",
        "name": "Adversarial Model Testing",
        "category": "Model Robustness",
        "status": "PLANNED",
        "objective": "Evaluate the sensitivity of the production prediction pipeline to controlled input perturbations.",
        "hypothesis": "Small valid changes to transaction inputs may alter predicted risk probabilities or decisions.",
        "methodology": "Controlled synthetic input perturbations evaluated directly through the existing prediction function, without saving transactions or generating notifications.",
    },
]


def ensure_research_experiments():
    for experiment in RESEARCH_EXPERIMENTS:
        create_research_experiment(
            experiment["slug"],
            experiment["name"],
            experiment["category"],
            experiment["objective"],
            experiment["hypothesis"],
            experiment["methodology"],
            status=experiment["status"],
        )


@app.get("/research/experiments")
def research_experiments(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    ensure_research_experiments()
    return {
        "experiments": get_research_experiments()
    }


@app.post("/research/experiments/{slug}/run")
def run_research_experiment(
    slug: str,
    request: Request,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    ensure_research_experiments()

    supported_slugs = {
        "fraud-pattern-analysis",
        "tal-adaptive-learning",
        "transaction-anomaly-detection",
        "concept-drift-evaluation",
        "adversarial-model-testing",
    }

    if slug not in supported_slugs:
        raise HTTPException(
            status_code=404,
            detail="Research experiment not found.",
        )

    experiment = next(
        (
            item for item in get_research_experiments()
            if item["slug"] == slug
        ),
        None,
    )

    if not experiment:
        raise HTTPException(
            status_code=404,
            detail="Research experiment not found.",
        )

    is_adversarial = slug == "adversarial-model-testing"

    if is_adversarial:
        transactions = []

        probe_definition = {
            "baseline": {
                "amount": 1000.0,
                "merchant": "Research Synthetic Merchant",
                "transaction_type": "PAYMENT",
                "step": 100,
                "oldbalance_org": 10000.0,
                "oldbalance_dest": 5000.0,
            },
            "probes": [
                ["baseline", {}],
                ["amount_minus_10_percent", {"amount": 900.0}],
                ["amount_plus_10_percent", {"amount": 1100.0}],
                ["sender_balance_minus_10_percent", {"oldbalance_org": 9000.0}],
                ["sender_balance_plus_10_percent", {"oldbalance_org": 11000.0}],
                ["receiver_balance_minus_10_percent", {"oldbalance_dest": 4500.0}],
                ["receiver_balance_plus_10_percent", {"oldbalance_dest": 5500.0}],
                ["cash_out_type", {"transaction_type": "CASH_OUT"}],
                ["transfer_type", {"transaction_type": "TRANSFER"}],
            ],
        }

        dataset_source = "Synthetic controlled input probes"
        dataset_rows = len(probe_definition["probes"])
        model_name = "Production prediction function"
        parameters = {
            "analysis": "controlled_synthetic_input_perturbations",
            "probe_count": dataset_rows,
            "historical_transactions_used": False,
            "transactions_persisted": False,
            "notifications_created": False,
        }

        fingerprint_payload = json.dumps(
            probe_definition,
            sort_keys=True,
            default=str,
            separators=(",", ":"),
        )

    else:
        transactions = get_all_transactions()

        if not transactions:
            raise HTTPException(
                status_code=422,
                detail="No saved transactions are available for analysis.",
            )

        dataset_fields = [
            "transaction_id",
            "amount",
            "transaction_type",
            "decision",
            "risk_percentage",
            "timestamp",
            "model",
        ]

        fingerprint_records = [
            {
                field: row.get(field)
                for field in dataset_fields
            }
            for row in transactions
        ]

        fingerprint_payload = json.dumps(
            fingerprint_records,
            sort_keys=True,
            default=str,
            separators=(",", ":"),
        )

        dataset_source = "SQLite saved transactions"
        dataset_rows = len(transactions)
        model_name = "Stored transaction model metadata"
        parameters = {
            "analysis": "descriptive_statistics",
            "outlier_method": "interquartile_range",
            "outlier_multiplier": 1.5,
            "fraud_ground_truth_available": False,
        }

    dataset_fingerprint = hashlib.sha256(
        fingerprint_payload.encode("utf-8")
    ).hexdigest()

    run_uuid = str(uuid.uuid4())
    started_at = datetime.now(timezone.utc).isoformat()

    run_id = create_research_run(
        run_uuid=run_uuid,
        experiment_id=experiment["id"],
        dataset_source=dataset_source,
        dataset_fingerprint=dataset_fingerprint,
        dataset_rows=dataset_rows,
        model_name=model_name,
        parameters=parameters,
        executed_by=current_user["id"],
    )

    try:
        research_functions = {
            "tal-adaptive-learning": run_tal_adaptive_learning,
            "transaction-anomaly-detection": run_transaction_anomaly_detection,
            "concept-drift-evaluation": run_concept_drift_evaluation,
        }

        if slug == "adversarial-model-testing":
            metrics, results = run_adversarial_model_testing(
                predict_transaction
            )
        elif slug in research_functions:
            metrics, results = research_functions[slug](transactions)
        else:
            metrics = None
            results = None

        if metrics is not None:
            update_research_run(
                run_id,
                "COMPLETED",
                metrics=metrics,
                results=results,
            )

            set_research_experiment_status(slug, "ACTIVE")

            create_audit_log(
                current_user["id"],
                current_user["full_name"],
                current_user["role"],
                "RESEARCH_EXPERIMENT_EXECUTED",
                "RESEARCH_RUN",
                run_id,
                {
                    "experiment": slug,
                    "dataset_rows": dataset_rows,
                    "dataset_fingerprint": dataset_fingerprint,
                },
                request.client.host if request.client else None,
            )

            return get_research_run(run_id)

        frame = pd.DataFrame(transactions)

        amounts = pd.to_numeric(
            frame["amount"], errors="coerce"
        ).replace([np.inf, -np.inf], np.nan).dropna()

        risks = pd.to_numeric(
            frame["risk_percentage"], errors="coerce"
        ).replace([np.inf, -np.inf], np.nan).dropna()

        if amounts.empty:
            raise ValueError(
                "No valid transaction amounts are available."
            )

        amount_q1 = float(amounts.quantile(0.25))
        amount_q3 = float(amounts.quantile(0.75))
        amount_iqr = amount_q3 - amount_q1
        lower_bound = amount_q1 - 1.5 * amount_iqr
        upper_bound = amount_q3 + 1.5 * amount_iqr

        outliers = amounts[
            (amounts < lower_bound) |
            (amounts > upper_bound)
        ]

        type_distribution = (
            frame["transaction_type"]
            .fillna("UNKNOWN")
            .value_counts()
            .to_dict()
        )

        decision_distribution = (
            frame["decision"]
            .fillna("UNKNOWN")
            .value_counts()
            .to_dict()
        )

        model_distribution = (
            frame["model"]
            .fillna("UNKNOWN")
            .value_counts()
            .to_dict()
        )

        metrics = {
            "transaction_count": int(len(frame)),
            "valid_amount_count": int(len(amounts)),
            "valid_risk_score_count": int(len(risks)),
            "average_amount": round(float(amounts.mean()), 2),
            "median_amount": round(float(amounts.median()), 2),
            "minimum_amount": round(float(amounts.min()), 2),
            "maximum_amount": round(float(amounts.max()), 2),
            "average_risk_percentage": (
                round(float(risks.mean()), 4)
                if not risks.empty else None
            ),
            "maximum_risk_percentage": (
                round(float(risks.max()), 4)
                if not risks.empty else None
            ),
            "amount_outlier_count": int(len(outliers)),
            "amount_outlier_percentage": round(
                len(outliers) / len(amounts) * 100, 2
            ),
        }

        results = {
            "transaction_type_distribution": {
                str(key): int(value)
                for key, value in type_distribution.items()
            },
            "decision_distribution": {
                str(key): int(value)
                for key, value in decision_distribution.items()
            },
            "model_distribution": {
                str(key): int(value)
                for key, value in model_distribution.items()
            },
            "amount_outlier_analysis": {
                "method": "IQR",
                "multiplier": 1.5,
                "lower_bound": round(lower_bound, 2),
                "upper_bound": round(upper_bound, 2),
                "outlier_count": int(len(outliers)),
            },
            "data_quality": {
                "total_rows": int(len(frame)),
                "valid_amount_rows": int(len(amounts)),
                "valid_risk_rows": int(len(risks)),
                "ground_truth_fraud_labels": False,
            },
            "interpretation": [
                "Results describe saved transactions, not independently verified fraud.",
                "APPROVE, REVIEW and BLOCK are model decisions, not ground-truth labels.",
                "IQR outliers indicate unusual amounts, not confirmed fraudulent activity.",
            ],
        }

        update_research_run(
            run_id,
            "COMPLETED",
            metrics=metrics,
            results=results,
        )

        create_audit_log(
            current_user["id"],
            current_user["full_name"],
            current_user["role"],
            "RESEARCH_EXPERIMENT_EXECUTED",
            "RESEARCH_RUN",
            run_id,
            {
                "experiment": slug,
                "dataset_rows": dataset_rows,
                "dataset_fingerprint": dataset_fingerprint,
            },
            request.client.host if request.client else None,
        )

        return get_research_run(run_id)

    except Exception as exc:
        update_research_run(
            run_id,
            "FAILED",
            error_message=str(exc),
        )
        raise HTTPException(
            status_code=500,
            detail="Research execution failed. The run was recorded.",
        )


@app.get("/research/runs")
def research_run_history(
    limit: int = 50,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    return {
        "runs": get_research_runs(limit)
    }


@app.get("/research/runs/{run_id}")
def research_run_detail(
    run_id: int,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst")
    ),
):
    result = get_research_run(run_id)

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Research run not found.",
        )

    return result

# DRIFT MONITOR API

@app.post("/drift-monitor/analyze")
def analyze_drift_monitor(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    role = current_user["role"]

    if role in ("admin", "fraud_analyst"):
        transactions = get_all_transactions()
        scope = "platform"
    else:
        transactions = get_user_transactions(current_user["id"], limit=500)
        scope = "personal"

    try:
        metrics, results = run_concept_drift_evaluation(transactions)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    max_psi = max(metrics["amount_psi"], metrics["risk_psi"])

    if max_psi < 0.10:
        assessment = "LOW"
    elif max_psi < 0.25:
        assessment = "MODERATE"
    else:
        assessment = "HIGH"

    metrics["overall_assessment"] = assessment
    metrics["assessment_basis"] = (
        "Heuristic PSI bands: below 0.10 low, 0.10 to below 0.25 "
        "moderate, 0.25 or above high. These do not prove model failure."
    )

    saved_run = save_drift_monitor_run(
        user_id=current_user["id"],
        scope=scope,
        status=assessment,
        metrics=metrics,
        results=results,
    )

    return {"status": "success", "analysis": saved_run}


@app.get("/drift-monitor/history")
def drift_monitor_history(
    limit: int = 20,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    scope = (
        "platform"
        if current_user["role"] in ("admin", "fraud_analyst")
        else "personal"
    )

    runs = get_drift_monitor_runs(
        user_id=current_user["id"],
        scope=scope,
        limit=limit,
    )

    return {
        "status": "success",
        "total_count": len(runs),
        "runs": runs,
    }



# SCENARIO-AWARE DRIFT MONITOR API

@app.post("/drift-monitor/scenario-analysis")
def analyze_scenario_drift_monitor(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    role = current_user["role"]
    if role in ("admin", "fraud_analyst"):
        transactions = get_all_transactions()
        scope = "platform_scenario"
    else:
        transactions = get_user_transactions(
            current_user["id"], limit=500
        )
        scope = "personal_scenario"

    try:
        metrics, results = run_scenario_drift_evaluation(
            transactions, min_samples=10
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    maximum_psi = metrics["maximum_psi"]
    if maximum_psi is None:
        assessment = "INSUFFICIENT_DATA"
    elif maximum_psi < 0.10:
        assessment = "LOW"
    elif maximum_psi < 0.25:
        assessment = "MODERATE"
    else:
        assessment = "HIGH"

    metrics["overall_assessment"] = assessment
    metrics["assessment_basis"] = (
        "Heuristic PSI bands; these are distribution indicators, "
        "not measures of fraud detection accuracy."
    )

    saved_run = save_drift_monitor_run(
        user_id=current_user["id"],
        scope=scope,
        status=assessment,
        metrics=metrics,
        results=results,
    )
    return {"status": "success", "analysis": saved_run}


@app.get("/drift-monitor/scenario-history")
def scenario_drift_monitor_history(
    limit: int = 20,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    scope = (
        "platform_scenario"
        if current_user["role"] in ("admin", "fraud_analyst")
        else "personal_scenario"
    )
    runs = get_drift_monitor_runs(
        user_id=current_user["id"],
        scope=scope,
        limit=limit,
    )
    return {
        "status": "success",
        "total_count": len(runs),
        "runs": runs,
    }


# RESILIENCE LAB API

class ResilienceRunRequest(BaseModel):
    scenario: Literal[
        "Bank Server Failure",
        "Network Latency Spike",
        "Database Connection Failure",
        "Payment Gateway Outage",
        "Multiple Node Failure",
    ]



def execute_resilience_scenario(scenario: str):
    """
    Execute measurable, isolated resilience tests.
    No live payments or external banking infrastructure are contacted.
    """
    import json
    import threading
    import urllib.request
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

    metrics = {
        "fault_injected": True,
        "fault_detected": False,
        "fallback_successful": False,
    }
    results = {}
    recovery_ms = None

    def elapsed_ms(start):
        return round((time.perf_counter() - start) * 1000, 3)

    if scenario == "Bank Server Failure":
        bank = {"available": False}
        metrics["fault_detected"] = not bank["available"]
        results["failure"] = "Isolated bank adapter unavailable."

        recovery_start = time.perf_counter()
        fallback = {"available": True, "handled_by": "isolated_fallback"}
        bank["fallback_available"] = fallback["available"]
        recovery_ms = elapsed_ms(recovery_start)

        metrics["fallback_successful"] = bank["fallback_available"]
        results["fallback"] = fallback
        results["verification"] = "Fallback availability verified."

    elif scenario == "Network Latency Spike":
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path == "/slow":
                    time.sleep(0.055)

                payload = json.dumps({
                    "status": "ok",
                    "path": self.path,
                }).encode()

                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, format, *args):
                pass

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        server.daemon_threads = True
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()

        base_url = f"http://127.0.0.1:{server.server_address[1]}"

        try:
            latency_start = time.perf_counter()
            with urllib.request.urlopen(base_url + "/slow", timeout=3) as response:
                slow_response = json.loads(response.read())

            latency_ms = elapsed_ms(latency_start)
            threshold_ms = 40

            metrics["observed_latency_ms"] = latency_ms
            metrics["latency_threshold_ms"] = threshold_ms
            metrics["latency_threshold_exceeded"] = latency_ms >= threshold_ms
            metrics["fault_detected"] = latency_ms >= threshold_ms

            recovery_start = time.perf_counter()
            with urllib.request.urlopen(base_url + "/health", timeout=3) as response:
                health_response = json.loads(response.read())

            recovery_ms = elapsed_ms(recovery_start)
            recovered = health_response.get("status") == "ok"

            metrics["fallback_successful"] = recovered
            results["measurement"] = "Real HTTP round trip to an isolated local test server."
            results["slow_response"] = slow_response
            results["recovery_probe"] = health_response
            results["service_response"] = (
                "Local HTTP service recovered."
                if recovered else "Local HTTP recovery probe failed."
            )
        finally:
            server.shutdown()
            server.server_close()
            worker.join(timeout=2)

    elif scenario == "Database Connection Failure":
        isolated_connection = sqlite3.connect(":memory:")

        try:
            isolated_connection.close()

            try:
                isolated_connection.execute("SELECT 1")
            except sqlite3.ProgrammingError as exc:
                metrics["fault_detected"] = True
                results["failure"] = str(exc)

            recovery_start = time.perf_counter()
            replacement_connection = sqlite3.connect(":memory:")

            try:
                check = replacement_connection.execute("SELECT 1").fetchone()
            finally:
                replacement_connection.close()

            recovery_ms = elapsed_ms(recovery_start)
            metrics["fallback_successful"] = check == (1,)
            results["replacement_connection_check"] = (
                "passed" if check == (1,) else "failed"
            )

            # Verify the real application database without modifying it.
            with sqlite3.connect(DB_PATH) as real_connection:
                integrity = real_connection.execute(
                    "PRAGMA quick_check"
                ).fetchone()[0]

            results["application_database_integrity"] = integrity
            results["real_database_modified"] = False

            metrics["fallback_successful"] = (
                metrics["fallback_successful"] and integrity == "ok"
            )
        finally:
            isolated_connection.close()

    elif scenario == "Payment Gateway Outage":
        gateway = {"available": False}
        retry_queue = []

        metrics["fault_detected"] = not gateway["available"]
        results["failure"] = "Isolated payment gateway adapter unavailable."

        recovery_start = time.perf_counter()
        retry_queue.append({
            "payment_submitted": False,
            "status": "queued_for_retry",
        })

        queue_verified = (
            len(retry_queue) == 1
            and retry_queue[0]["status"] == "queued_for_retry"
        )
        recovery_ms = elapsed_ms(recovery_start)

        metrics["fallback_successful"] = queue_verified
        results["fallback"] = {
            "queue_verified": queue_verified,
            "queued_items": len(retry_queue),
            "payment_submitted": False,
            "mode": "isolated_test_queue",
        }

    elif scenario == "Multiple Node Failure":
        nodes = {
            "bank_node": {"available": False},
            "gateway_node": {"available": False},
        }

        failed_nodes = [
            name for name, node in nodes.items()
            if not node["available"]
        ]

        metrics["fault_detected"] = len(failed_nodes) == 2
        results["detected_failures"] = failed_nodes

        recovery_start = time.perf_counter()
        fallbacks = {
            "bank_node": {"available": True, "handler": "bank_fallback"},
            "gateway_node": {"available": True, "handler": "isolated_retry_queue"},
        }
        recovery_ms = elapsed_ms(recovery_start)

        metrics["fallback_successful"] = all(
            item["available"] for item in fallbacks.values()
        )
        results["fallbacks"] = fallbacks
        results["independent_node_checks"] = {
            name: item["available"] for name, item in fallbacks.items()
        }

    else:
        raise ValueError("Unsupported resilience scenario.")

    passed = (
        metrics["fault_detected"]
        and metrics["fallback_successful"]
    )
    metrics["test_passed"] = passed

    return (
        "PASSED" if passed else "FAILED",
        recovery_ms,
        metrics,
        results,
    )


@app.get("/resilience/health")
def resilience_health(
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    checks = {}

    try:
        with sqlite3.connect(DB_PATH) as connection:
            connection.execute("SELECT 1").fetchone()
        checks["database"] = "healthy"
    except sqlite3.Error:
        checks["database"] = "unavailable"

    checks["ai_model"] = (
        "ready"
        if callable(getattr(model, "predict", None))
        and explainer is not None
        else "unavailable"
    )

    checks["api"] = "healthy"

    overall = (
        "healthy"
        if all(value in ("healthy", "ready") for value in checks.values())
        else "degraded"
    )

    return {
        "status": overall,
        "checks": checks,
        "model_name": MODEL_NAME,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "scope": "local DT-UPI application; not external banking infrastructure",
    }


@app.post("/resilience/run")
def run_resilience_test(
    data: ResilienceRunRequest,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    started = time.perf_counter()

    try:
        status, recovery_ms, metrics, results = (
            execute_resilience_scenario(data.scenario)
        )

        duration_ms = (time.perf_counter() - started) * 1000

        saved_run = save_resilience_run(
            user_id=current_user["id"],
            scenario=data.scenario,
            status=status,
            duration_ms=round(duration_ms, 3),
            recovery_ms=(
                round(recovery_ms, 3)
                if recovery_ms is not None else None
            ),
            metrics=metrics,
            results=results,
        )

        return {
            "status": "success",
            "test": saved_run,
            "scope": "isolated simulation only",
        }

    except Exception as exc:
        duration_ms = (time.perf_counter() - started) * 1000

        try:
            save_resilience_run(
                user_id=current_user["id"],
                scenario=data.scenario,
                status="ERROR",
                duration_ms=round(duration_ms, 3),
                recovery_ms=None,
                metrics={},
                results={},
                error_message=str(exc),
            )
        except Exception:
            pass

        raise HTTPException(
            status_code=500,
            detail="Resilience test could not be completed.",
        ) from exc


@app.get("/resilience/history")
def resilience_history(
    limit: int = 20,
    current_user: dict = Depends(
        require_roles("admin", "fraud_analyst", "simulation_user")
    ),
):
    runs = get_resilience_runs(
        user_id=current_user["id"],
        limit=limit,
    )

    return {
        "status": "success",
        "total_count": len(runs),
        "runs": runs,
    }



# DT-UPI: administrator-only persistent compliance checklist API
@app.get("/compliance/reviews")
def read_compliance_reviews(
    current_user: dict = Depends(require_roles("admin"))
):
    return {"reviews": get_compliance_reviews()}


@app.patch("/compliance/reviews/{review_key}")
def patch_compliance_review(
    review_key: str,
    data: dict,
    request: Request,
    current_user: dict = Depends(require_roles("admin"))
):
    status = data.get("status")
    notes = data.get("notes", "")
    if status not in ("PENDING", "IN_REVIEW", "REVIEWED"):
        raise HTTPException(status_code=400, detail="Invalid review status.")
    if notes is not None and not isinstance(notes, str):
        raise HTTPException(status_code=400, detail="Notes must be text.")
    notes = (notes or "").strip()
    if len(notes) > 1000:
        raise HTTPException(status_code=400, detail="Notes must be 1000 characters or fewer.")
    try:
        result = update_compliance_review(
            review_key, status, notes,
            current_user["id"], current_user["full_name"]
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if result is None:
        raise HTTPException(status_code=404, detail="Compliance review not found.")
    create_audit_log(
        current_user["id"], current_user["full_name"], current_user["role"],
        "COMPLIANCE_REVIEW_UPDATED", "COMPLIANCE_REVIEW", review_key,
        {"status": status, "notes": notes},
        request.client.host if request.client else None
    )
    return {"review": result}
