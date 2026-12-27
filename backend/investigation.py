
import json
from datetime import datetime, timezone

from backend.database import get_connection


def create_investigation_case(transaction):
    """Create an investigation case for suspicious transactions."""

    decision = transaction.get("decision", "UNKNOWN")
    risk = float(transaction.get("risk_percentage") or 0)

    if decision not in ("REVIEW", "BLOCK"):
        return None

    transaction_id = transaction["transaction_id"]
    severity = "HIGH" if decision == "BLOCK" else "MEDIUM"

    explanation = transaction.get("explanation") or {}

    ai_decision = transaction.get("ai_decision", decision)
    policy_decision = transaction.get("policy_decision")
    policy_rule = transaction.get("policy_rule")
    matched_policy_rules = transaction.get("matched_policy_rules", [])

    findings = [
        f"Original AI decision: {ai_decision}",
        f"Final transaction decision: {decision}",
        f"Model risk score: {risk:.2f}%"
    ]

    if policy_decision:
        findings.append(f"Custom policy action: {policy_decision}")

    if policy_rule:
        findings.append(
            f"Matched policy rule: {policy_rule.get('name', 'Unnamed rule')}"
        )

    for matched_rule in matched_policy_rules:
        findings.append(
            f"Matched rule: {matched_rule.get('name', 'Unnamed rule')} "
            f"-> {matched_rule.get('action', 'UNKNOWN')}"
        )

    if risk >= 95:
        findings.append("Very high model risk score.")
    elif risk >= 90:
        findings.append("High model risk score.")

    top_features = explanation.get("top_features", [])

    for feature in top_features:
        label = feature.get("label") or feature.get("feature", "Feature")
        effect = feature.get("effect")

        if effect:
            findings.append(f"{label}: {effect}")

    evidence = {
        "transaction_id": transaction_id,
        "amount": transaction.get("amount"),
        "transaction_type": (
            transaction.get("transaction_type")
            or transaction.get("type")
        ),
        "merchant": transaction.get("merchant"),
        "fraud_probability": transaction.get("fraud_probability"),
        "risk_percentage": risk,
        "decision": decision,
        "ai_decision": ai_decision,
        "policy_decision": policy_decision,
        "policy_rule": policy_rule,
        "matched_policy_rules": matched_policy_rules,
        "decision_source": transaction.get("decision_source", "AI"),
        "model": transaction.get("model"),

        "findings": findings,

        "explanation_method": (
            explanation.get("method") if explanation else None
        ),

        "top_features": (
            explanation.get("top_features", []) if explanation else []
        )
    }

    with get_connection() as connection:

        existing = connection.execute(
            """
            SELECT case_id
            FROM investigation_cases
            WHERE transaction_id = ?
            """,
            (transaction_id,)
        ).fetchone()

        if existing:
            return dict(existing)

        cursor = connection.execute(
            """
            INSERT INTO investigation_cases
            (transaction_id, severity, status, evidence, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                transaction_id,
                severity,
                "OPEN",
                json.dumps(evidence),
                datetime.now(timezone.utc).isoformat()
            )
        )

        return {
            "case_id": cursor.lastrowid,
            "transaction_id": transaction_id,
            "severity": severity,
            "status": "OPEN"
        }


def get_investigation_cases():
    """Retrieve investigation cases with decoded evidence."""

    with get_connection() as connection:

        rows = connection.execute(
            """
            SELECT *
            FROM investigation_cases
            ORDER BY case_id DESC
            """
        ).fetchall()

        cases = []

        for row in rows:
            case = dict(row)

            try:
                case["evidence"] = json.loads(case["evidence"])
            except (json.JSONDecodeError, TypeError):
                case["evidence"] = {}

            cases.append(case)

        return cases



def update_investigation_case_status(case_id, status):
    """Update and return an investigation case status."""

    allowed_statuses = ("OPEN", "UNDER REVIEW", "CLOSED")

    if status not in allowed_statuses:
        raise ValueError("Invalid investigation status.")

    with get_connection() as connection:
        connection.execute(
            """
            UPDATE investigation_cases
            SET status = ?
            WHERE case_id = ?
            """,
            (status, case_id)
        )

        row = connection.execute(
            """
            SELECT *
            FROM investigation_cases
            WHERE case_id = ?
            """,
            (case_id,)
        ).fetchone()

        if row is None:
            return None

        case = dict(row)

        try:
            case["evidence"] = json.loads(case["evidence"])
        except (json.JSONDecodeError, TypeError):
            case["evidence"] = {}

        return case
