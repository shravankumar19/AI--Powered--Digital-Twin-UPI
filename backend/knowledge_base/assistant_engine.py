import json
import re
from pathlib import Path
from difflib import SequenceMatcher

KNOWLEDGE_FILE = Path(__file__).resolve().parent / "knowledge.json"

STOP_WORDS = {
    "a", "an", "the", "is", "are", "was", "were", "do", "does",
    "did", "i", "me", "my", "mine", "we", "our", "you", "your",
    "to", "for", "of", "in", "on", "at", "and", "or", "but",
    "how", "what", "why", "where", "when", "can", "could",
    "would", "should", "please", "tell", "show", "explain",
    "about", "with", "this", "that", "it", "be", "have", "has",
    "want", "know", "help", "understand", "me"
}

SYNONYMS = {
    "payment": {"transaction", "transfer", "pay", "send"},
    "payments": {"payment", "transactions", "transfers"},
    "transaction": {"payment", "transfer", "record"},
    "transactions": {"transaction", "history", "records"},
    "history": {"transactions", "records", "activity"},
    "previous": {"past", "old", "earlier", "recent"},
    "past": {"previous", "old", "earlier"},
    "fraud": {"risk", "suspicious", "unsafe"},
    "risk": {"fraud", "score", "suspicious", "probability"},
    "blocked": {"block", "rejected", "declined"},
    "block": {"blocked", "rejected", "declined"},
    "review": {"investigate", "checking", "pending"},
    "alert": {"notification", "warning", "message"},
    "alerts": {"notifications", "warnings"},
    "notification": {"alert", "message"},
    "notifications": {"alerts", "messages"},
    "missing": {"not", "received", "absent"},
    "receive": {"get", "received"},
    "signin": {"login", "authentication", "session"},
    "password": {"login", "authentication", "reset"},
    "profile": {"account", "personal", "details"},
    "twin": {"digital", "behaviour", "behavior", "profile"},
    "explanation": {"reason", "shap", "feature", "impact"},
    "server": {"backend", "api", "fastapi"},
    "error": {"issue", "problem", "failure"},
    "remove": {"delete", "clear"},
    "read": {"view", "seen"},
    "model": {"xgboost", "prediction", "machine"},
    "verification": {"otp", "email", "verify"},
    "simulate": {"simulation", "test", "demo"},
    "simulation": {"simulate", "test", "demo"},
}

CATEGORY_HINTS = {
    "Dashboard and Workspace": {
        "dashboard", "workspace", "home", "overview", "navigation"
    },
    "UPI Transaction Simulator": {
        "simulate", "simulation", "merchant", "amount", "cash_in",
        "cash_out", "debit", "transfer", "payment"
    },
    "Transactions and History": {
        "transaction", "transactions", "history", "previous",
        "past", "record", "records", "blocked", "rejected"
    },
    "AI Risk and Fraud Detection": {
        "fraud", "risk", "score", "prediction", "xgboost",
        "shap", "suspicious", "model"
    },
    "Transaction Analytics": {
        "analytics", "chart", "graph", "statistics", "metrics"
    },
    "Digital Twin": {
        "twin", "behaviour", "behavior", "profile", "network"
    },
    "Notifications": {
        "notification", "notifications", "alert", "alerts",
        "missing", "unread"
    },
    "Authentication and Profile": {
        "login", "signin", "password", "signup", "register",
        "google", "email", "otp", "profile"
    },
    "Security and Privacy": {
        "security", "privacy", "safe", "data", "protect"
    },
    "Backend and Troubleshooting": {
        "backend", "server", "api", "fastapi", "error",
        "crash", "loading", "notworking"
    },
}

# Specific intents take priority over general word matching.
INTENT_RULES = [
    (
        ("real money", "live payment", "actual payment", "send money",
         "real upi", "bank payment"),
        "UPI Transaction Simulator"
    ),
    (
        ("simulate", "simulation", "create transaction",
         "new transaction", "run a transaction"),
        "UPI Transaction Simulator"
    ),
    (
        ("previous payment", "previous payments", "past payment",
         "past payments", "payment history", "payment records",
         "previous transaction", "previous transactions",
         "transaction history", "my transactions", "old transactions",
         "see my payments", "view my payments"),
        "Transactions and History"
    ),
    (
        ("transaction blocked", "why blocked", "blocked transaction",
         "payment blocked", "why payment blocked",
         "why was payment blocked", "why was my transaction blocked",
         "why did transaction block", "payment rejected",
         "transaction rejected", "why was my transaction"),
        "Transactions and History"
    ),
    (
        ("risk score", "fraud score", "fraud detection",
         "risk prediction", "xgboost", "shap"),
        "AI Risk and Fraud Detection"
    ),
    (
        ("notification missing", "not getting notification",
         "no notifications", "notification not showing",
         "not receiving alert", "missing alert"),
        "Notifications"
    ),
    (
        ("reset password", "forgot password", "password recovery"),
        "Authentication and Profile"
    ),
    (
        ("google login", "google sign in", "google authentication"),
        "Authentication and Profile"
    ),
    (
        ("backend not working", "server not responding",
         "api not working", "backend error"),
        "Backend and Troubleshooting"
    ),
]


def normalize(text):
    text = str(text).lower()
    text = re.sub(r"[^a-z0-9_\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def tokens(text):
    words = {
        word for word in normalize(text).split()
        if word not in STOP_WORDS and len(word) > 1
    }

    expanded = set(words)

    for word in words:
        expanded.update(SYNONYMS.get(word, set()))

    return expanded


def load_knowledge():
    if not KNOWLEDGE_FILE.exists():
        return []

    try:
        with KNOWLEDGE_FILE.open("r", encoding="utf-8") as file:
            data = json.load(file)

        return data if isinstance(data, list) else []
    except (OSError, json.JSONDecodeError):
        return []


def detect_category(question):
    normalized = normalize(question)

    for phrases, category in INTENT_RULES:
        if any(normalize(phrase) in normalized for phrase in phrases):
            return category

    query_tokens = tokens(normalized)
    scores = {}

    for category, hints in CATEGORY_HINTS.items():
        scores[category] = len(query_tokens & hints)

    if not scores:
        return None

    best_category = max(scores, key=scores.get)
    best_score = scores[best_category]

    if best_score == 0:
        return None

    tied = [
        category for category, score in scores.items()
        if score == best_score
    ]

    return best_category if len(tied) == 1 else None


def find_answer(question, threshold=0.34):
    normalized_question = normalize(question)

    if not normalized_question:
        return None

    knowledge = load_knowledge()

    if not knowledge:
        return None

    query_tokens = tokens(normalized_question)

    if not query_tokens:
        return None

    preferred_category = detect_category(normalized_question)

    # Group duplicate answers so repeated question variants
    # do not receive an unfair advantage.
    answer_groups = {}

    for item in knowledge:
        answer = str(item.get("answer", "")).strip()
        category = item.get("category", "General")

        if not answer:
            continue

        key = (category, answer)
        answer_groups.setdefault(key, []).append(item)

    best_item = None
    best_score = 0.0
    second_score = 0.0

    for (category, answer), items in answer_groups.items():

        if preferred_category and category != preferred_category:
            continue

        group_best_score = 0.0
        group_best_item = None

        for item in items:
            keywords = item.get("keywords", [])
            if not isinstance(keywords, list):
                keywords = []

            candidate_text = " ".join([
                str(item.get("question", "")),
                " ".join(str(word) for word in keywords)
            ])

            candidate_tokens = tokens(candidate_text)

            overlap = query_tokens & candidate_tokens
            union = query_tokens | candidate_tokens

            jaccard = len(overlap) / max(len(union), 1)
            coverage = len(overlap) / max(len(query_tokens), 1)

            phrase_score = SequenceMatcher(
                None,
                normalized_question,
                normalize(item.get("question", ""))
            ).ratio()

            score = (
                jaccard * 0.30
                + coverage * 0.45
                + phrase_score * 0.25
            )

            if score > group_best_score:
                group_best_score = score
                group_best_item = item

        if group_best_score > best_score:
            second_score = best_score
            best_score = group_best_score
            best_item = group_best_item
        elif group_best_score > second_score:
            second_score = group_best_score

    if best_item is None or best_score < threshold:
        return None

    # Reject uncertain matches when two different answers
    # have nearly identical scores.
    if second_score and best_score - second_score < 0.025:
        return None

    return {
        "reply": best_item["answer"],
        "category": best_item.get("category", "General"),
        "confidence": round(best_score, 3),
        "assistant": "DT-UPI Support Assistant",
    }
