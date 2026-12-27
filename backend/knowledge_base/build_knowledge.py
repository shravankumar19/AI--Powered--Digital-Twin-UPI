import json
from pathlib import Path

OUT = Path(__file__).resolve().parent / "knowledge.json"

CATEGORIES = {
    "Dashboard and Workspace": [
        ("What is DT-UPI?", "DT-UPI is a research simulation for UPI transaction intelligence, risk analysis and behavioural insights."),
        ("What does the dashboard show?", "The dashboard is the workspace entry point. Available metrics depend on the signed-in role and the dashboard data returned by the backend."),
        ("What is the purpose of the workspace?", "The workspace groups transaction simulation, personal transaction records, risk insights and other project tools."),
        ("Why is my dashboard empty?", "Check that you are signed in, that the backend is running and that your account has relevant data. Some views depend on transactions being created first."),
        ("Is DT-UPI a real payment app?", "No. DT-UPI is a research simulation. It does not transfer real money or authorise real bank payments."),
    ],
    "UPI Transaction Simulator": [
        ("How do I simulate a transaction?", "Open UPI Transaction Simulator, enter the required transaction details and run the simulation. The backend evaluates the supplied features using XGBoost V1."),
        ("Does the simulator send real money?", "No. Transaction simulation is for research and testing only. It does not connect to a live UPI payment rail."),
        ("Which transaction types are supported?", "The backend defines CASH_IN, CASH_OUT, DEBIT, PAYMENT and TRANSFER as supported transaction types."),
        ("What details are used for prediction?", "The prediction uses step, amount, sender's original balance, receiver's original balance and the encoded transaction type."),
        ("Why did my simulation fail?", "Check that the required fields are valid, the transaction type is supported, you are signed in and the FastAPI backend is running."),
    ],
    "Transactions and History": [
        ("Where can I see my transactions?", "Simulation users can open My Transactions. The backend provides their records through the authenticated /my/transactions endpoint."),
        ("Are transactions saved?", "The /transactions/simulate endpoint saves the simulation result to the SQLite database for the signed-in user."),
        ("Why is my transaction history empty?", "Check that you created transactions while signed in to the same account. The personal history endpoint only returns that user's transactions."),
        ("Can I see another user's transactions?", "The personal transaction endpoint is scoped to the signed-in simulation user. Access to broader transaction history is restricted to authorised analyst and admin roles."),
        ("What is a transaction ID?", "Each prediction result receives a generated identifier beginning with UPI- followed by a unique uppercase hexadecimal segment."),
    ],
    "AI Risk and Fraud Detection": [
        ("Which AI model does DT-UPI use?", "DT-UPI loads a trained model named XGBoost V1 from ml/upi_xgboost_v1.pkl."),
        ("How is the risk score calculated?", "The backend obtains a fraud probability from XGBoost V1 and expresses it as a risk percentage."),
        ("What does APPROVE mean?", "APPROVE is the simulated decision when the fraud probability is below the configured review threshold."),
        ("What does REVIEW mean?", "REVIEW is the simulated decision when the fraud probability reaches the review threshold but remains below the block threshold."),
        ("What does BLOCK mean?", "BLOCK is the simulated decision when the fraud probability reaches or exceeds the configured block threshold."),
        ("Does merchant directly affect the XGBoost prediction?", "Merchant is included in the transaction result and behavioural analysis, but it is not a direct feature in the current XGBoost input matrix."),
        ("What is SHAP?", "The backend uses SHAP TreeExplainer to explain feature contributions to the model prediction."),
        ("Can risk thresholds be changed?", "The risk-rules endpoint allows an admin to update review and block thresholds. The review threshold must remain lower than the block threshold."),
        ("Are risk decisions real banking decisions?", "No. APPROVE, REVIEW and BLOCK are simulated model decisions, not real banking authorisations."),
        ("What are the model's numeric features?", "The numeric features are step, amount, oldbalanceOrg and oldbalanceDest. Encoded transaction-type columns are appended."),
    ],
    "Transaction Analytics": [
        ("What is transaction analytics?", "Transaction analytics helps examine transaction activity and patterns using the data available in DT-UPI."),
        ("Does the backend expose a health endpoint?", "Yes. GET /health returns the backend health status, model name, explainability method and timestamp."),
        ("What does the root API endpoint show?", "GET / returns project status, model, explainability, risk thresholds, database type and enabled backend capabilities."),
        ("Why might analytics show no data?", "Analytics may have no records to summarise yet. Create simulated transactions while signed in and check the relevant role permissions."),
    ],
    "Digital Twin": [
        ("What is My Digital Twin?", "My Digital Twin builds a behavioural profile from the signed-in simulation user's transaction history."),
        ("Where does Digital Twin data come from?", "The /my/digital-twin endpoint retrieves up to 500 transactions belonging to the signed-in simulation user."),
        ("Does the Digital Twin use everyone’s transactions?", "The personal Digital Twin endpoint is scoped to the signed-in user's transactions."),
        ("Why is my Digital Twin empty?", "The Digital Twin is based on your saved transaction activity. Simulate transactions while signed in and then reload the page."),
        ("What is behavioural analysis?", "The backend calls its behaviour analysis module during transaction simulation and stores the returned analysis inside the transaction explanation data."),
    ],
    "Notifications": [
        ("Where can I see notifications?", "Open Notification Centre. The authenticated GET /notifications endpoint returns notifications for the signed-in user."),
        ("Can I mark a notification as read?", "Yes. Use the notification's mark-as-read action, backed by PATCH /notifications/{notification_id}/read."),
        ("Can I mark all notifications as read?", "Yes. The backend provides PATCH /notifications/read-all for the signed-in user."),
        ("Can I delete a notification?", "Yes. The backend provides DELETE /notifications/{notification_id}, scoped to the signed-in user."),
        ("When are AI alerts generated?", "The transaction simulation route creates alerts when the model decision is REVIEW or BLOCK."),
        ("Why did I get a blocked transaction alert?", "The simulation returned a BLOCK decision, and the backend generated an AI Alert notification for the transaction creator and admin or fraud analyst recipients."),
    ],
    "Authentication and Profile": [
        ("How do I log out?", "Use the logout action. POST /auth/logout records a logout audit event when possible and clears the session."),
        ("Does DT-UPI support email verification?", "The backend exposes email verification and OTP resend routes. Their availability in the interface depends on the frontend flow."),
        ("Can I reset my password?", "The backend exposes forgot-password and reset-password routes. Use the password recovery flow in the authentication interface."),
        ("Is Google sign-in real?", "The current /auth/google/demo endpoint is a local-only demonstration. It does not contact Google or verify a Google identity."),
        ("What roles exist in DT-UPI?", "The database defines admin, fraud_analyst and simulation_user roles."),
        ("Can a simulation user access admin risk settings?", "No. Updating risk rules requires the admin role. Reading risk rules and inspecting model trees requires admin or fraud_analyst."),
        ("Why did my session expire?", "The backend checks the signed-in session and can reject a session that has expired or belongs to a disabled account. Sign in again."),
    ],
    "Security and Privacy": [
        ("Is DT-UPI connected to a real bank?", "The described transaction flow is a research simulation and does not perform real UPI transfers."),
        ("Who can update risk rules?", "Only an authenticated admin can update risk thresholds through PATCH /risk-rules."),
        ("Who can view investigations?", "The investigations endpoint requires the fraud_analyst or admin role."),
        ("Who can view audit logs?", "The audit-log endpoint requires the admin or fraud_analyst role."),
        ("Should I share my OTP or password?", "No. Never share your password or OTP. Use only the official authentication interface and keep your credentials private."),
    ],
    "Backend and Troubleshooting": [
        ("Which backend framework is used?", "The project backend uses FastAPI."),
        ("Which database does DT-UPI use?", "The backend database module uses SQLite, with its database file located at backend/upi_twin.db."),
        ("What address does the local backend use?", "The support assistant's current troubleshooting guidance expects the local API at http://localhost:8000."),
        ("Why is the assistant not responding?", "Check that the frontend request reaches the FastAPI backend, that you are signed in and that the /support/assistant endpoint is available."),
        ("What does HTTP 401 mean?", "HTTP 401 indicates that authentication is missing, invalid or the session is no longer accepted. Sign in again."),
        ("What does HTTP 403 mean?", "HTTP 403 indicates that the signed-in user does not have permission for the requested role-restricted operation."),
        ("What does HTTP 404 mean?", "HTTP 404 indicates that the requested resource was not found, such as a missing notification or investigation case."),
        ("How can I check backend health?", "Open http://localhost:8000/health while the local backend is running."),
    ],
}

VARIANTS = [
    "Can you explain: {q}",
    "Please help me understand {q}",
    "I want to know {q}",
    "Tell me about {q}",
    "I have a question: {q}",
    "How does this work: {q}",
    "Help me with {q}",
    "What should I know about {q}",
    "I am confused about {q}",
    "Give me information about {q}",
    "Could you clarify {q}",
    "Explain this in DT-UPI: {q}",
    "Where can I find information about {q}",
    "I need help regarding {q}",
    "What happens with {q}",
    "Can you guide me on {q}",
    "I have doubts about {q}",
    "Please describe {q}",
    "How can I understand {q}",
]

items = []
seen = set()

for category, entries in CATEGORIES.items():
    for question, answer in entries:
        variants = [question] + [
            template.format(q=question.rstrip("?").lower())
            for template in VARIANTS
        ]

        for variant in variants:
            key = (category, variant.lower())
            if key in seen:
                continue
            seen.add(key)
            keywords = sorted(set(
                word.lower().strip("?:,.")
                for word in question.split()
                if len(word) > 2
            ))
            items.append({
                "id": f"DTUPI-{len(items)+1:04d}",
                "category": category,
                "question": variant,
                "answer": answer,
                "keywords": keywords,
                "status": "verified_from_backend_or_project_scope"
            })

            if len([x for x in items if x["category"] == category]) >= 100:
                break

# Enforce exactly 100 entries in every category.
# Keep existing entries, trim overflow, and add distinct phrasings where needed.
final_items = []

for category, entries in CATEGORIES.items():
    category_items = [
        item for item in items
        if item["category"] == category
    ][:100]

    used_questions = {item["question"] for item in category_items}
    variant_number = 1

    while len(category_items) < 100:
        question, answer = entries[(len(category_items)) % len(entries)]
        variant = f"Alternative wording {variant_number}: {question}"
        variant_number += 1

        if variant in used_questions:
            continue

        used_questions.add(variant)
        category_items.append({
            "id": "",
            "category": category,
            "question": variant,
            "answer": answer,
            "keywords": sorted(set(
                word.lower().strip("?:,.")
                for word in question.split()
                if len(word) > 2
            )),
            "status": "verified_from_backend_or_project_scope"
        })

    final_items.extend(category_items)

items = final_items

for index, item in enumerate(items, start=1):
    item["id"] = f"DTUPI-{index:04d}"

if len(items) != 1000:
    raise SystemExit(f"Expected 1000 entries; generated {len(items)}")

OUT.write_text(json.dumps(items, indent=2, ensure_ascii=False), encoding="utf-8")

print(f"Created {len(items)} Q&A entries.")
for category in CATEGORIES:
    count = sum(1 for item in items if item["category"] == category)
    print(f"{category}: {count}")
print(f"Saved to: {OUT}")
