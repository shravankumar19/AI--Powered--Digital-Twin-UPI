from collections import Counter
from datetime import datetime, timezone, timedelta
from statistics import median

from backend.database import get_user_transactions


def _parse_timestamp(value):
    if not value:
        return None

    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    except (TypeError, ValueError):
        return None


def analyze_user_transaction(
    user_id,
    amount,
    merchant,
    transaction_type,
    timestamp=None,
):
    """
    Compare a proposed transaction with this user's previous transactions.
    This is a behavioural anomaly score, separate from the XGBoost fraud score.
    """

    history = get_user_transactions(user_id, limit=500)

    records = []
    for item in history:
        try:
            old_amount = float(item.get("amount") or 0)
        except (TypeError, ValueError):
            continue

        if old_amount <= 0:
            continue

        records.append({
            "amount": old_amount,
            "merchant": str(item.get("merchant") or "").strip().casefold(),
            "type": str(item.get("transaction_type") or "").strip().upper(),
            "timestamp": _parse_timestamp(item.get("timestamp")),
        })

    count = len(records)

    if count < 5:
        return {
            "status": "learning",
            "is_anomaly": False,
            "behaviour_score": None,
            "risk_level": "INSUFFICIENT_HISTORY",
            "history_count": count,
            "minimum_required": 5,
            "message": (
                f"Your Digital Twin needs at least 5 previous transactions. "
                f"It currently has {count}."
            ),
            "reasons": [],
        }

    scores = []
    reasons = []

    historical_amounts = [item["amount"] for item in records]
    amount_median = median(historical_amounts)
    amount_mad = median(
        [abs(value - amount_median) for value in historical_amounts]
    )

    proposed_amount = float(amount)
    amount_score = 0

    if amount_median > 0:
        if amount_mad > 0:
            robust_z = (
                0.6745 * abs(proposed_amount - amount_median) / amount_mad
            )
            amount_score = min(60, max(0, (robust_z - 2) * 12))
        elif proposed_amount > amount_median * 2:
            amount_score = min(
                60,
                30 + 15 * (proposed_amount / amount_median - 2),
            )

        if amount_score >= 20:
            reasons.append({
                "factor": "Unusual transaction amount",
                "details": (
                    f"Proposed amount ₹{proposed_amount:,.2f} differs "
                    f"from your historical median of ₹{amount_median:,.2f}."
                ),
                "score": round(amount_score, 2),
            })

    scores.append(amount_score)

    known_merchants = {
        item["merchant"] for item in records if item["merchant"]
    }
    merchant_key = str(merchant or "").strip().casefold()

    merchant_score = 0 if merchant_key in known_merchants else 25
    if merchant_score:
        reasons.append({
            "factor": "Unfamiliar merchant",
            "details": "This merchant does not appear in your recorded transaction history.",
            "score": merchant_score,
        })

    scores.append(merchant_score)

    known_types = {item["type"] for item in records if item["type"]}
    type_key = str(transaction_type or "").strip().upper()

    type_score = 0 if type_key in known_types else 15
    if type_score:
        reasons.append({
            "factor": "Unfamiliar transaction type",
            "details": "This transaction type has not appeared in your recorded history.",
            "score": type_score,
        })

    scores.append(type_score)

    proposed_time = _parse_timestamp(timestamp) or datetime.now(timezone.utc)
    historical_hours = [
        item["timestamp"].hour
        for item in records
        if item["timestamp"] is not None
    ]
    historical_hours_ist = [
        item["timestamp"].astimezone(timezone(timedelta(hours=5, minutes=30))).hour
        for item in records
        if item["timestamp"] is not None
    ]

    hour_score = 0
    if historical_hours:
        hour_counts = Counter(historical_hours)
        if proposed_time.hour not in hour_counts:
            hour_score = 15
            reasons.append({
                "factor": "Unusual transaction time",
                "details": (
                    f"You have no recorded transactions in the "
                    f"{proposed_time.hour:02d}:00 hour."
                ),
                "score": hour_score,
            })

    scores.append(hour_score)

    behaviour_score = round(min(100, sum(scores)), 2)

    if behaviour_score >= 60:
        risk_level = "HIGH"
    elif behaviour_score >= 35:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    return {
        "status": "analysed",
        "is_anomaly": behaviour_score >= 60,
        "behaviour_score": behaviour_score,
        "risk_level": risk_level,
        "history_count": count,
        "baseline": {
            "median_transaction_amount": round(amount_median, 2),
            "known_merchants": len(known_merchants),
            "known_transaction_types": sorted(known_types),
            "recorded_active_hours": sorted(set(historical_hours_ist)),
        },
        "reasons": reasons,
        "message": (
            "Unusual behaviour detected against your personal history."
            if behaviour_score >= 60
            else "No strong behavioural anomaly detected."
        ),
    }
