
import sqlite3
import random
import json
import uuid
from pathlib import Path
from datetime import datetime, timezone


DB_PATH = Path(__file__).resolve().parent / "upi_twin.db"

VALID_ROLES = (
    "admin",
    "fraud_analyst",
    "simulation_user"
)


def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_db():
    with get_connection() as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'simulation_user',
                status TEXT NOT NULL DEFAULT 'ACTIVE',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            UPDATE users
            SET role = 'simulation_user'
            WHERE role = 'user'
        """)

        # Ensure transactions table exists before migrations.
        connection.execute("""
            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                transaction_id TEXT UNIQUE NOT NULL,
                amount REAL NOT NULL,
                merchant TEXT NOT NULL,
                transaction_type TEXT NOT NULL,
                fraud_probability REAL NOT NULL,
                risk_percentage REAL NOT NULL,
                decision TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                model TEXT NOT NULL,
                simulation BOOLEAN NOT NULL DEFAULT 1,
                sender_account_id TEXT,
                receiver_merchant_id TEXT,
                bank_id TEXT,
                explanation TEXT,
                user_id INTEGER,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)

        # Safely migrate older transaction databases.
        existing_columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(transactions)"
            ).fetchall()
        }

        new_columns = {
            "sender_account_id": "TEXT",
            "receiver_merchant_id": "TEXT",
            "bank_id": "TEXT",
            "explanation": "TEXT",
            "user_id": "INTEGER REFERENCES users(id)",
            "simulation_scenario": "TEXT NOT NULL DEFAULT 'UNSPECIFIED'"
        }

        for column, data_type in new_columns.items():
            if column not in existing_columns:
                connection.execute(
                    f"ALTER TABLE transactions ADD COLUMN {column} {data_type}"
                )

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_transactions_user
            ON transactions(user_id, id DESC)
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS investigation_cases (
                case_id INTEGER PRIMARY KEY AUTOINCREMENT,
                transaction_id TEXT UNIQUE NOT NULL,
                severity TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'OPEN',
                evidence TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (transaction_id)
                    REFERENCES transactions(transaction_id)
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS virtual_banks (
                bank_id TEXT PRIMARY KEY,
                bank_name TEXT NOT NULL,
                bank_type TEXT DEFAULT 'SIMULATED'
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS virtual_accounts (
                account_id TEXT PRIMARY KEY,
                user_name TEXT NOT NULL,
                bank_id TEXT NOT NULL,
                account_type TEXT DEFAULT 'SIMULATED',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS user_demo_accounts (
                user_id INTEGER PRIMARY KEY,
                account_id TEXT NOT NULL UNIQUE,
                upi_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
                simulated_balance REAL NOT NULL DEFAULT 50000,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (account_id) REFERENCES virtual_accounts(account_id)
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS wallet_ledger (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                account_id TEXT NOT NULL,
                operation TEXT NOT NULL CHECK (
                    operation IN ('ADD_FUNDS', 'WITHDRAW', 'ADJUSTMENT')
                ),
                amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
                balance_before_paise INTEGER NOT NULL CHECK (balance_before_paise >= 0),
                balance_after_paise INTEGER NOT NULL CHECK (balance_after_paise >= 0),
                reason TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (account_id) REFERENCES virtual_accounts(account_id)
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user
            ON wallet_ledger(user_id, id DESC)
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS merchants (
                merchant_id TEXT PRIMARY KEY,
                merchant_name TEXT UNIQUE NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                transaction_id TEXT,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'System',
                created_at TEXT NOT NULL,
                read INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (transaction_id)
                    REFERENCES transactions(transaction_id)
                    ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_notifications_user_created
            ON notifications(user_id, created_at DESC)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_notifications_user_read
            ON notifications(user_id, read)
        """)

        banks = [
            ("BANK-001", "Virtual Bank Alpha", "SIMULATED"),
            ("BANK-002", "Virtual Bank Beta", "SIMULATED"),
            ("BANK-003", "Virtual Bank Gamma", "SIMULATED")
        ]

        connection.executemany("""
            INSERT OR IGNORE INTO virtual_banks
            (bank_id, bank_name, bank_type)
            VALUES (?, ?, ?)
        """, banks)

        for number in range(1, 31):
            account_id = f"ACC-{number:04d}"
            user_name = f"Virtual User {number:02d}"
            bank_id = banks[(number - 1) % len(banks)][0]

            connection.execute("""
                INSERT OR IGNORE INTO virtual_accounts
                (account_id, user_name, bank_id)
                VALUES (?, ?, ?)
            """, (account_id, user_name, bank_id))


        # DT_UPI_OTP_STAGE1: secure email verification and password-reset codes
        connection.execute("""
            CREATE TABLE IF NOT EXISTS email_otps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL COLLATE NOCASE,
                purpose TEXT NOT NULL,
                code_hash TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                resend_after TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(email, purpose)
            )
        """)


        connection.execute("""
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                user_name TEXT NOT NULL,
                user_role TEXT NOT NULL,
                action TEXT NOT NULL,
                resource_type TEXT,
                resource_id TEXT,
                details TEXT,
                ip_address TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS audit_log_visibility (
                audit_log_id INTEGER PRIMARY KEY,
                hidden_by_user_id INTEGER,
                hidden_at TEXT NOT NULL,
                FOREIGN KEY (audit_log_id)
                    REFERENCES audit_logs(id) ON DELETE CASCADE,
                FOREIGN KEY (hidden_by_user_id)
                    REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_audit_logs_created
            ON audit_logs(created_at DESC)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_audit_logs_user
            ON audit_logs(user_id, created_at DESC)
        """)


        connection.execute("""
            CREATE TABLE IF NOT EXISTS risk_rules (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                review_threshold REAL NOT NULL,
                block_threshold REAL NOT NULL,
                updated_at TEXT NOT NULL,
                updated_by INTEGER
            )
        """)

        connection.execute("""
            INSERT OR IGNORE INTO risk_rules
            (id, review_threshold, block_threshold, updated_at, updated_by)
            VALUES (1, 0.90, 0.95, CURRENT_TIMESTAMP, NULL)
        """)

        # RESEARCH STUDIO: persistent experiment definitions
        connection.execute("""
            CREATE TABLE IF NOT EXISTS research_experiments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                objective TEXT NOT NULL,
                hypothesis TEXT NOT NULL,
                methodology TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'ACTIVE',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        # RESEARCH STUDIO: reproducible experiment execution history
        connection.execute("""
            CREATE TABLE IF NOT EXISTS research_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_uuid TEXT NOT NULL UNIQUE,
                experiment_id INTEGER NOT NULL,
                status TEXT NOT NULL,
                dataset_source TEXT,
                dataset_fingerprint TEXT,
                dataset_rows INTEGER,
                model_name TEXT,
                parameters_json TEXT,
                metrics_json TEXT,
                results_json TEXT,
                error_message TEXT,
                started_at TEXT NOT NULL,
                completed_at TEXT,
                executed_by INTEGER,
                FOREIGN KEY (experiment_id)
                    REFERENCES research_experiments(id) ON DELETE CASCADE,
                FOREIGN KEY (executed_by)
                    REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_research_runs_experiment
            ON research_runs(experiment_id, started_at DESC)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_research_runs_status
            ON research_runs(status, started_at DESC)
        """)


        connection.execute("""
            CREATE TABLE IF NOT EXISTS drift_monitor_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                scope TEXT NOT NULL,
                status TEXT NOT NULL,
                metrics_json TEXT NOT NULL,
                results_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_drift_monitor_runs_user
            ON drift_monitor_runs(user_id, created_at DESC)
        """)

        # RISK RULES: persistent custom policy rules
        connection.execute("""
            CREATE TABLE IF NOT EXISTS risk_policy_rules (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT DEFAULT '',
                field TEXT NOT NULL,
                operator TEXT NOT NULL,
                value_json TEXT NOT NULL,
                action TEXT NOT NULL CHECK (
                    action IN ('APPROVE', 'REVIEW', 'BLOCK')
                ),
                priority INTEGER NOT NULL DEFAULT 100,
                enabled INTEGER NOT NULL DEFAULT 1 CHECK (
                    enabled IN (0, 1)
                ),
                created_by INTEGER,
                updated_by INTEGER,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (created_by)
                    REFERENCES users(id) ON DELETE SET NULL,
                FOREIGN KEY (updated_by)
                    REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_risk_policy_rules_priority
            ON risk_policy_rules(enabled, priority ASC, id ASC)
        """)

        # RISK RULES: immutable change history
        connection.execute("""
            CREATE TABLE IF NOT EXISTS risk_rule_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rule_id INTEGER,
                event_type TEXT NOT NULL,
                actor_id INTEGER,
                snapshot_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (actor_id)
                    REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_risk_rule_history_created
            ON risk_rule_history(created_at DESC)
        """)

        # RESILIENCE LAB: persistent isolated test history
        connection.execute("""
            CREATE TABLE IF NOT EXISTS resilience_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                scenario TEXT NOT NULL,
                status TEXT NOT NULL,
                duration_ms REAL NOT NULL,
                recovery_ms REAL,
                metrics_json TEXT NOT NULL,
                results_json TEXT NOT NULL,
                error_message TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id)
                    REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_resilience_runs_user
            ON resilience_runs(user_id, created_at DESC)
        """)


        # MODEL REGISTRY: persistent model metadata
        connection.execute("""
            CREATE TABLE IF NOT EXISTS model_registry (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                version TEXT NOT NULL,
                model_type TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                framework TEXT NOT NULL DEFAULT 'Not specified',
                artifact_path TEXT,
                status TEXT NOT NULL DEFAULT 'Development'
                    CHECK (status IN (
                        'Development', 'Testing', 'Production', 'Archived'
                    )),
                created_by INTEGER,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(name COLLATE NOCASE, version),
                FOREIGN KEY (created_by)
                    REFERENCES users(id) ON DELETE SET NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_model_registry_status
            ON model_registry(status)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_model_registry_updated
            ON model_registry(updated_at DESC)
        """)


# MODEL REGISTRY DATABASE HELPERS

def get_model_registry():
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT * FROM model_registry
            ORDER BY updated_at DESC, id DESC
        """).fetchall()
        return [dict(row) for row in rows]


def get_registered_model(model_id):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT * FROM model_registry WHERE id = ?
        """, (model_id,)).fetchone()
        return dict(row) if row else None


def create_registered_model(data, user_id):
    now = datetime.now(timezone.utc).isoformat()
    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO model_registry (
                name, version, model_type, description, framework,
                artifact_path, status, created_by, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 'Development', ?, ?, ?)
        """, (
            data["name"], data["version"], data["model_type"],
            data.get("description", ""), data.get("framework", "Not specified"),
            data.get("artifact_path"), user_id, now, now
        ))
        return get_registered_model(cursor.lastrowid)


def update_registered_model(model_id, updates):
    allowed = {"status", "description", "framework", "artifact_path"}
    fields = [(key, value) for key, value in updates.items() if key in allowed]

    if not fields:
        return get_registered_model(model_id)

    now = datetime.now(timezone.utc).isoformat()
    assignments = ", ".join(f"{key} = ?" for key, _ in fields)

    with get_connection() as connection:
        connection.execute(
            f"UPDATE model_registry SET {assignments}, updated_at = ? WHERE id = ?",
            [value for _, value in fields] + [now, model_id]
        )
    return get_registered_model(model_id)


def delete_registered_model(model_id):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM model_registry WHERE id = ?", (model_id,)
        )
        return cursor.rowcount > 0



def get_risk_rules():
    with get_connection() as connection:
        row = connection.execute(
            "SELECT review_threshold, block_threshold, updated_at, updated_by "
            "FROM risk_rules WHERE id = 1"
        ).fetchone()
        if not row:
            raise RuntimeError("Risk rules are not initialized.")
        return dict(row)


def save_risk_rules(review_threshold, block_threshold, updated_by):
    with get_connection() as connection:
        connection.execute("""
            UPDATE risk_rules
            SET review_threshold = ?, block_threshold = ?,
                updated_at = ?, updated_by = ?
            WHERE id = 1
        """, (
            review_threshold,
            block_threshold,
            datetime.now(timezone.utc).isoformat(),
            updated_by,
        ))
    return get_risk_rules()


# TRANSACTION FUNCTIONS

def save_transaction(data, account_id=None, user_id=None):
    with get_connection() as connection:

        if user_id is not None:
            user = connection.execute(
                "SELECT id, role FROM users WHERE id = ? AND status = 'ACTIVE'",
                (user_id,)
            ).fetchone()

            if not user:
                raise ValueError("Invalid transaction owner.")

            if user["role"] == "simulation_user":
                personal_account = connection.execute("""
                    SELECT account_id
                    FROM user_demo_accounts
                    WHERE user_id = ?
                """, (user_id,)).fetchone()

                if not personal_account:
                    raise ValueError(
                        "Create your demo account before simulating transactions."
                    )

                owned_account_id = personal_account["account_id"]

                if account_id and account_id != owned_account_id:
                    raise ValueError("You cannot use another user's demo account.")

                account_id = owned_account_id

        if account_id:
            account = connection.execute("""
                SELECT account_id, bank_id
                FROM virtual_accounts
                WHERE account_id = ?
            """, (account_id,)).fetchone()

            if not account:
                raise ValueError(
                    f"Account {account_id} does not exist."
                )
        else:
            accounts = connection.execute("""
                SELECT account_id, bank_id
                FROM virtual_accounts
            """).fetchall()

            if not accounts:
                raise RuntimeError(
                    "Virtual accounts have not been initialized."
                )

            account = random.choice(accounts)

        merchant_name = data["merchant"]

        connection.execute("""
            INSERT OR IGNORE INTO merchants
            (merchant_id, merchant_name)
            VALUES ('MER-' || lower(hex(randomblob(6))), ?)
        """, (merchant_name,))

        merchant = connection.execute("""
            SELECT merchant_id
            FROM merchants
            WHERE merchant_name = ?
        """, (merchant_name,)).fetchone()

        explanation = data.get("explanation")
        explanation_json = (
            json.dumps(explanation)
            if explanation is not None else None
        )

        connection.execute("""
            INSERT INTO transactions (
                transaction_id, amount, merchant, transaction_type,
                fraud_probability, risk_percentage, decision, timestamp,
                model, simulation, sender_account_id,
                receiver_merchant_id, bank_id, explanation, user_id,
                simulation_scenario
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data["transaction_id"],
            data["amount"],
            merchant_name,
            data["type"],
            data["fraud_probability"],
            data["risk_percentage"],
            data["decision"],
            data["timestamp"],
            data["model"],
            data["simulation"],
            account["account_id"],
            merchant["merchant_id"],
            account["bank_id"],
            explanation_json,
            user_id,
            data.get("simulation_scenario", "UNSPECIFIED")
        ))


def get_user_demo_account(user_id):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT
                d.user_id,
                d.account_id,
                d.upi_id,
                d.simulated_balance,
                d.created_at,
                a.user_name,
                a.bank_id,
                b.bank_name
            FROM user_demo_accounts d
            JOIN virtual_accounts a ON a.account_id = d.account_id
            JOIN virtual_banks b ON b.bank_id = a.bank_id
            WHERE d.user_id = ?
        """, (user_id,)).fetchone()

        return dict(row) if row else None


def create_user_demo_account(user_id, bank_id):
    with get_connection() as connection:
        user = connection.execute("""
            SELECT id, full_name, role, status
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        if not user or user["role"] != "simulation_user" or user["status"] != "ACTIVE":
            raise ValueError("An active Simulation User account is required.")

        existing = connection.execute("""
            SELECT
                d.user_id,
                d.account_id,
                d.upi_id,
                d.simulated_balance,
                d.created_at,
                a.user_name,
                a.bank_id,
                b.bank_name
            FROM user_demo_accounts d
            JOIN virtual_accounts a ON a.account_id = d.account_id
            JOIN virtual_banks b ON b.bank_id = a.bank_id
            WHERE d.user_id = ?
        """, (user_id,)).fetchone()

        if existing:
            return dict(existing)

        bank = connection.execute("""
            SELECT bank_id
            FROM virtual_banks
            WHERE bank_id = ?
        """, (bank_id,)).fetchone()

        if not bank:
            raise ValueError("Select a valid DT-UPI demo bank.")

        account_id = "DT-" + uuid.uuid4().hex[:12].upper()
        upi_id = f"demo{user_id}{uuid.uuid4().hex[:6]}@dtupi"

        connection.execute("""
            INSERT INTO virtual_accounts
                (account_id, user_name, bank_id, account_type)
            VALUES (?, ?, ?, 'PERSONAL_DEMO')
        """, (account_id, user["full_name"], bank_id))

        connection.execute("""
            INSERT INTO user_demo_accounts
                (user_id, account_id, upi_id, simulated_balance)
            VALUES (?, ?, ?, 50000)
        """, (user_id, account_id, upi_id))

    return get_user_demo_account(user_id)



def update_user_demo_account(user_id, bank_id, upi_id):
    upi_id = upi_id.strip().lower()

    with get_connection() as connection:
        account = connection.execute("""
            SELECT account_id
            FROM user_demo_accounts
            WHERE user_id = ?
        """, (user_id,)).fetchone()

        if not account:
            raise ValueError("Create your demo account first.")

        bank = connection.execute("""
            SELECT bank_id FROM virtual_banks WHERE bank_id = ?
        """, (bank_id,)).fetchone()

        if not bank:
            raise ValueError("Select a valid DT-UPI demo bank.")

        duplicate = connection.execute("""
            SELECT user_id FROM user_demo_accounts
            WHERE upi_id = ? COLLATE NOCASE AND user_id != ?
        """, (upi_id, user_id)).fetchone()

        if duplicate:
            raise ValueError("This demo UPI ID is already in use.")

        connection.execute("""
            UPDATE user_demo_accounts
            SET upi_id = ?
            WHERE user_id = ?
        """, (upi_id, user_id))

        connection.execute("""
            UPDATE virtual_accounts
            SET bank_id = ?
            WHERE account_id = ?
        """, (bank_id, account["account_id"]))

    return get_user_demo_account(user_id)


def apply_wallet_operation(user_id, operation, amount, reason):
    from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

    operation = str(operation).upper().strip()
    reason = str(reason).strip()

    if operation not in ("ADD_FUNDS", "WITHDRAW", "ADJUSTMENT"):
        raise ValueError("Unsupported wallet operation.")

    if not reason or len(reason) > 200:
        raise ValueError("Enter a reason between 1 and 200 characters.")

    try:
        amount_decimal = Decimal(str(amount))
        if not amount_decimal.is_finite() or amount_decimal <= 0:
            raise ValueError
        amount_paise = int(
            (amount_decimal * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        )
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError("Enter a valid positive amount.")

    if amount_paise < 1 or amount_paise > 100000000000:
        raise ValueError("Amount is outside the permitted wallet limit.")

    with get_connection() as connection:
        connection.execute("BEGIN IMMEDIATE")

        account = connection.execute("""
            SELECT account_id, simulated_balance
            FROM user_demo_accounts
            WHERE user_id = ?
        """, (user_id,)).fetchone()

        if not account:
            raise ValueError("Create your demo account first.")

        before_paise = int(
            (Decimal(str(account["simulated_balance"])) * 100).quantize(
                Decimal("1"), rounding=ROUND_HALF_UP
            )
        )

        if operation == "ADD_FUNDS":
            after_paise = before_paise + amount_paise
        elif operation == "WITHDRAW":
            after_paise = before_paise - amount_paise
        else:
            after_paise = amount_paise
            amount_paise = abs(after_paise - before_paise)

        if after_paise < 0:
            raise ValueError("Insufficient demo wallet balance.")

        if operation == "ADJUSTMENT" and amount_paise == 0:
            raise ValueError("The requested balance is already current.")

        connection.execute("""
            UPDATE user_demo_accounts
            SET simulated_balance = ?
            WHERE user_id = ?
        """, (after_paise / 100, user_id))

        connection.execute("""
            INSERT INTO wallet_ledger (
                user_id, account_id, operation, amount_paise,
                balance_before_paise, balance_after_paise, reason
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id, account["account_id"], operation, amount_paise,
            before_paise, after_paise, reason
        ))

        row = connection.execute("""
            SELECT id, operation, amount_paise, balance_before_paise,
                   balance_after_paise, reason, created_at
            FROM wallet_ledger
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT 1
        """, (user_id,)).fetchone()

    return {
        "balance": after_paise / 100,
        "entry": dict(row),
    }


def get_wallet_ledger(user_id, limit=100):
    limit = max(1, min(int(limit), 500))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT id, operation, amount_paise, balance_before_paise,
                   balance_after_paise, reason, created_at
            FROM wallet_ledger
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
        """, (user_id, limit)).fetchall()

        return [dict(row) for row in rows]


def get_user_transactions(user_id, limit=100):
    limit = max(1, min(int(limit), 500))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT *
            FROM transactions
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
        """, (user_id, limit)).fetchall()

        return _format_transactions(rows)


def _format_transactions(rows):
    transactions = []

    for row in rows:
        transaction = dict(row)
        raw_explanation = transaction.get("explanation")

        if raw_explanation:
            try:
                transaction["explanation"] = json.loads(raw_explanation)
            except (json.JSONDecodeError, TypeError):
                transaction["explanation"] = None
        else:
            transaction["explanation"] = None

        transactions.append(transaction)

    return transactions


def get_accounts_without_transactions():
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT a.account_id, a.user_name, a.bank_id
            FROM virtual_accounts a
            LEFT JOIN transactions t
                ON a.account_id = t.sender_account_id
            WHERE t.id IS NULL
            ORDER BY a.account_id
        """).fetchall()

        return [dict(row) for row in rows]


def get_all_transactions():
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT *
            FROM transactions
            ORDER BY id DESC
        """).fetchall()

        return _format_transactions(rows)


def get_network_summary():
    with get_connection() as connection:
        return {
            "banks": connection.execute(
                "SELECT COUNT(*) FROM virtual_banks"
            ).fetchone()[0],
            "accounts": connection.execute(
                "SELECT COUNT(*) FROM virtual_accounts"
            ).fetchone()[0],
            "merchants": connection.execute(
                "SELECT COUNT(*) FROM merchants"
            ).fetchone()[0],
            "transactions": connection.execute(
                "SELECT COUNT(*) FROM transactions"
            ).fetchone()[0]
        }


def get_network_data():
    with get_connection() as connection:
        banks = [
            dict(row)
            for row in connection.execute(
                "SELECT * FROM virtual_banks"
            ).fetchall()
        ]

        accounts = [
            dict(row)
            for row in connection.execute(
                "SELECT * FROM virtual_accounts"
            ).fetchall()
        ]

        merchants = [
            dict(row)
            for row in connection.execute(
                "SELECT * FROM merchants"
            ).fetchall()
        ]

        transactions = [
            dict(row)
            for row in connection.execute("""
                SELECT transaction_id, amount, decision,
                       sender_account_id, receiver_merchant_id, bank_id
                FROM transactions
                ORDER BY id DESC
            """).fetchall()
        ]

        return {
            "banks": banks,
            "accounts": accounts,
            "merchants": merchants,
            "transactions": transactions
        }


def get_user_network_data(user_id):
    """Return only graph nodes connected to this user's transactions."""
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT transaction_id, amount, merchant, transaction_type,
                   fraud_probability, risk_percentage, decision, timestamp,
                   model, simulation, sender_account_id,
                   receiver_merchant_id, bank_id, explanation
            FROM transactions
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT 500
        """, (user_id,)).fetchall()

        transactions = _format_transactions(rows)

        account_ids = list({
            row["sender_account_id"]
            for row in transactions
            if row["sender_account_id"]
        })
        merchant_ids = list({
            row["receiver_merchant_id"]
            for row in transactions
            if row["receiver_merchant_id"]
        })
        bank_ids = list({
            row["bank_id"]
            for row in transactions
            if row["bank_id"]
        })

        def fetch_nodes(table, id_column, ids):
            if not ids:
                return []
            placeholders = ",".join("?" for _ in ids)
            query = f"""
                SELECT * FROM {table}
                WHERE {id_column} IN ({placeholders})
            """
            return [
                dict(row)
                for row in connection.execute(query, ids).fetchall()
            ]

        return {
            "banks": fetch_nodes("virtual_banks", "bank_id", bank_ids),
            "accounts": fetch_nodes("virtual_accounts", "account_id", account_ids),
            "merchants": fetch_nodes("merchants", "merchant_id", merchant_ids),
            "transactions": transactions
        }


# USER ACCOUNT FUNCTIONS

def create_user(full_name, email, password_hash):
    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO users (
                full_name, email, password_hash, role, status
            )
            VALUES (?, ?, ?, 'simulation_user', 'ACTIVE')
        """, (full_name, email, password_hash))

        return {
            "id": cursor.lastrowid,
            "full_name": full_name,
            "email": email,
            "role": "simulation_user"
        }


def get_user_by_email(email):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT *
            FROM users
            WHERE email = ? COLLATE NOCASE
        """, (email,)).fetchone()

        return dict(row) if row else None


def get_user_by_id(user_id):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT id, full_name, email, role, status, created_at
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        return dict(row) if row else None


def get_all_users():
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT id, full_name, email, role, status, created_at
            FROM users
            ORDER BY id ASC
        """).fetchall()

        return [dict(row) for row in rows]




def delete_user_account(user_id, admin_user, ip_address=None):
    """Safely remove a regular account while preserving financial and audit records."""
    with get_connection() as connection:
        target = connection.execute("""
            SELECT id, full_name, email, role, status
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        if not target:
            return None

        target = dict(target)

        # Privileged accounts are permanently protected.
        if target["role"] in ("admin", "fraud_analyst"):
            raise ValueError(
                "Administrator and Fraud Analyst accounts are protected and cannot be deleted."
            )

        transaction_count = connection.execute("""
            SELECT COUNT(*)
            FROM transactions
            WHERE user_id = ?
        """, (user_id,)).fetchone()[0]

        deletion_type = "ANONYMIZED" if transaction_count else "PERMANENT"

        # Remove personal notifications and pending verification/reset codes.
        connection.execute(
            "DELETE FROM notifications WHERE user_id = ?",
            (user_id,),
        )
        connection.execute(
            "DELETE FROM email_otps WHERE email = ? COLLATE NOCASE",
            (target["email"],),
        )

        # Remove user-specific operational history.
        # Table names are fixed here, never supplied by the request.
        for history_table in ("resilience_runs", "drift_monitor_runs"):
            exists = connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
                (history_table,),
            ).fetchone()

            if exists:
                connection.execute(
                    f"DELETE FROM {history_table} WHERE user_id = ?",
                    (user_id,),
                )

        details = {
            "target_user_id": user_id,
            "target_role": target["role"],
            "deletion_type": deletion_type,
            "transactions_retained": transaction_count,
            "notifications_removed": True,
            "pending_otps_removed": True,
        }

        # Keep a permanent audit record of the administrator's action.
        connection.execute("""
            INSERT INTO audit_logs (
                user_id, user_name, user_role, action,
                resource_type, resource_id, details,
                ip_address, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            admin_user["id"],
            admin_user["full_name"],
            admin_user["role"],
            "USER_DELETED",
            "USER",
            str(user_id),
            json.dumps(details),
            ip_address,
            datetime.now(timezone.utc).isoformat(),
        ))

        if transaction_count:
            # Keep the user row because transactions reference users(id).
            # Replace credentials and personal profile details.
            connection.execute("""
                UPDATE users
                SET full_name = ?,
                    email = ?,
                    password_hash = ?,
                    role = 'simulation_user',
                    status = 'DISABLED'
                WHERE id = ?
            """, (
                "Deleted User",
                f"deleted-{user_id}-{uuid.uuid4().hex}@deleted.invalid",
                uuid.uuid4().hex,
                user_id,
            ))
        else:
            # Foreign keys preserve or detach permitted historical references.
            connection.execute(
                "DELETE FROM users WHERE id = ?",
                (user_id,),
            )

        return {
            "user_id": user_id,
            "deletion_type": deletion_type,
            "transactions_retained": transaction_count,
        }

def update_user_profile(user_id, full_name):
    with get_connection() as connection:
        cursor = connection.execute("""
            UPDATE users
            SET full_name = ?
            WHERE id = ?
        """, (full_name, user_id))
        return cursor.rowcount > 0


def update_user_role(user_id, role):
    if role not in VALID_ROLES:
        raise ValueError("Invalid user role.")

    with get_connection() as connection:
        cursor = connection.execute("""
            UPDATE users
            SET role = ?
            WHERE id = ?
        """, (role, user_id))

        return cursor.rowcount > 0


def update_user_status(user_id, status):
    if status not in ("ACTIVE", "DISABLED"):
        raise ValueError("Invalid user status.")

    with get_connection() as connection:
        cursor = connection.execute("""
            UPDATE users
            SET status = ?
            WHERE id = ?
        """, (status, user_id))

        return cursor.rowcount > 0


# NOTIFICATION FUNCTIONS

def create_notification(
    user_id,
    title,
    message,
    category="System",
    transaction_id=None
):
    created_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO notifications (
                user_id, transaction_id, title, message,
                category, created_at, read
            )
            VALUES (?, ?, ?, ?, ?, ?, 0)
        """, (
            user_id,
            transaction_id,
            title,
            message,
            category,
            created_at
        ))

        return cursor.lastrowid


def get_notifications(user_id, limit=100):
    limit = max(1, min(int(limit), 100))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT id, transaction_id, title, message,
                   category, created_at, read
            FROM notifications
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
        """, (user_id, limit)).fetchall()

        result = []

        for row in rows:
            item = dict(row)
            item["read"] = bool(item["read"])
            item["time"] = item["created_at"]
            result.append(item)

        return result


def mark_notification_read(notification_id, user_id):
    with get_connection() as connection:
        cursor = connection.execute("""
            UPDATE notifications
            SET read = 1
            WHERE id = ? AND user_id = ?
        """, (notification_id, user_id))

        return cursor.rowcount > 0


def mark_all_notifications_read(user_id):
    with get_connection() as connection:
        cursor = connection.execute("""
            UPDATE notifications
            SET read = 1
            WHERE user_id = ? AND read = 0
        """, (user_id,))

        return cursor.rowcount


def delete_notification(notification_id, user_id):
    with get_connection() as connection:
        cursor = connection.execute("""
            DELETE FROM notifications
            WHERE id = ? AND user_id = ?
        """, (notification_id, user_id))

        return cursor.rowcount > 0


# AUDIT LOG FUNCTIONS

def create_audit_log(
    user_id,
    user_name,
    user_role,
    action,
    resource_type=None,
    resource_id=None,
    details=None,
    ip_address=None,
):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO audit_logs (
                user_id, user_name, user_role, action,
                resource_type, resource_id, details,
                ip_address, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                user_name,
                user_role,
                action,
                resource_type,
                str(resource_id) if resource_id is not None else None,
                json.dumps(details or {}),
                ip_address,
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        return cursor.lastrowid


def get_audit_logs(limit=200, action=None):
    limit = max(1, min(int(limit), 500))

    with get_connection() as connection:
        query = """
            SELECT audit_logs.*
            FROM audit_logs
            LEFT JOIN audit_log_visibility
                ON audit_log_visibility.audit_log_id = audit_logs.id
            WHERE audit_log_visibility.audit_log_id IS NULL
        """
        params = []

        if action:
            query += " AND audit_logs.action = ?"
            params.append(action)

        query += " ORDER BY audit_logs.id DESC LIMIT ?"
        params.append(limit)

        rows = connection.execute(query, params).fetchall()
        logs = []

        for row in rows:
            item = dict(row)
            try:
                item["details"] = json.loads(item["details"] or "{}")
            except (json.JSONDecodeError, TypeError):
                item["details"] = {}
            logs.append(item)

        return logs



def get_user_security_activity(user_id, limit=50):
    """Return only the signed-in user's visible login/logout audit events."""
    limit = max(1, min(int(limit), 100))

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                audit_logs.id,
                audit_logs.action,
                audit_logs.resource_type,
                audit_logs.created_at,
                audit_logs.ip_address,
                audit_logs.details
            FROM audit_logs
            LEFT JOIN audit_log_visibility
                ON audit_log_visibility.audit_log_id = audit_logs.id
            WHERE audit_logs.user_id = ?
              AND audit_logs.action IN ('LOGIN', 'LOGOUT')
              AND audit_log_visibility.audit_log_id IS NULL
            ORDER BY audit_logs.id DESC
            LIMIT ?
            """,
            (user_id, limit),
        ).fetchall()

        activities = []
        for row in rows:
            item = dict(row)
            try:
                item["details"] = json.loads(item["details"] or "{}")
            except (json.JSONDecodeError, TypeError):
                item["details"] = {}
            activities.append(item)

        return activities


def hide_audit_log(audit_log_id, admin_user, ip_address=None):
    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        target = connection.execute(
            "SELECT id, action FROM audit_logs WHERE id = ?",
            (audit_log_id,)
        ).fetchone()

        if target is None:
            return None

        if target["action"] in ("AUDIT_LOG_HIDDEN", "AUDIT_LOG_RESTORED"):
            raise ValueError("Audit management events cannot be hidden.")

        existing = connection.execute(
            "SELECT audit_log_id FROM audit_log_visibility WHERE audit_log_id = ?",
            (audit_log_id,)
        ).fetchone()

        if existing:
            raise ValueError("This audit event is already hidden.")

        connection.execute("""
            INSERT INTO audit_log_visibility (
                audit_log_id, hidden_by_user_id, hidden_at
            ) VALUES (?, ?, ?)
        """, (audit_log_id, admin_user["id"], now))

        connection.execute("""
            INSERT INTO audit_logs (
                user_id, user_name, user_role, action,
                resource_type, resource_id, details,
                ip_address, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            admin_user["id"],
            admin_user.get("full_name") or "Administrator",
            admin_user["role"],
            "AUDIT_LOG_HIDDEN",
            "AUDIT_LOG",
            str(audit_log_id),
            json.dumps({
                "hidden_event_id": audit_log_id,
                "original_action": target["action"]
            }),
            ip_address,
            now
        ))

        return {"audit_log_id": audit_log_id, "hidden_at": now}


def get_hidden_audit_logs(limit=200):
    limit = max(1, min(int(limit), 500))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT audit_logs.*, audit_log_visibility.hidden_at,
                   audit_log_visibility.hidden_by_user_id
            FROM audit_logs
            INNER JOIN audit_log_visibility
                ON audit_log_visibility.audit_log_id = audit_logs.id
            ORDER BY audit_log_visibility.hidden_at DESC
            LIMIT ?
        """, (limit,)).fetchall()

        logs = []
        for row in rows:
            item = dict(row)
            try:
                item["details"] = json.loads(item["details"] or "{}")
            except (json.JSONDecodeError, TypeError):
                item["details"] = {}
            logs.append(item)

        return logs


def restore_audit_log(audit_log_id, admin_user, ip_address=None):
    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        hidden = connection.execute(
            "SELECT audit_log_id FROM audit_log_visibility WHERE audit_log_id = ?",
            (audit_log_id,)
        ).fetchone()

        if hidden is None:
            return None

        connection.execute(
            "DELETE FROM audit_log_visibility WHERE audit_log_id = ?",
            (audit_log_id,)
        )

        connection.execute("""
            INSERT INTO audit_logs (
                user_id, user_name, user_role, action,
                resource_type, resource_id, details,
                ip_address, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            admin_user["id"],
            admin_user.get("full_name") or "Administrator",
            admin_user["role"],
            "AUDIT_LOG_RESTORED",
            "AUDIT_LOG",
            str(audit_log_id),
            json.dumps({"restored_event_id": audit_log_id}),
            ip_address,
            now
        ))

        return {"audit_log_id": audit_log_id, "restored_at": now}


# RESEARCH STUDIO DATABASE FUNCTIONS

def create_research_experiment(
    slug, name, category, objective, hypothesis, methodology,
    status="PLANNED"
):
    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        connection.execute("""
            INSERT OR IGNORE INTO research_experiments (
                slug, name, category, objective,
                hypothesis, methodology, status,
                created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            slug, name, category, objective,
            hypothesis, methodology, status, now, now
        ))

        row = connection.execute("""
            SELECT * FROM research_experiments WHERE slug = ?
        """, (slug,)).fetchone()

        return dict(row)


def get_research_experiments():
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT e.*,
                   COUNT(r.id) AS total_runs
            FROM research_experiments e
            LEFT JOIN research_runs r ON r.experiment_id = e.id
            GROUP BY e.id
            ORDER BY e.id
        """).fetchall()

        return [dict(row) for row in rows]



def set_research_experiment_status(slug, status):
    allowed_statuses = {"ACTIVE", "PLANNED", "DISABLED"}

    if status not in allowed_statuses:
        raise ValueError("Invalid research experiment status.")

    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        cursor = connection.execute("""
            UPDATE research_experiments
            SET status = ?, updated_at = ?
            WHERE slug = ?
        """, (status, now, slug))

        return cursor.rowcount > 0


def create_research_run(
    run_uuid, experiment_id, dataset_source,
    dataset_fingerprint, dataset_rows, model_name,
    parameters, executed_by
):
    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO research_runs (
                run_uuid, experiment_id, status,
                dataset_source, dataset_fingerprint,
                dataset_rows, model_name, parameters_json,
                metrics_json, results_json, started_at,
                executed_by
            )
            VALUES (?, ?, 'RUNNING', ?, ?, ?, ?, ?, '{}', '{}', ?, ?)
        """, (
            run_uuid, experiment_id, dataset_source,
            dataset_fingerprint, dataset_rows, model_name,
            json.dumps(parameters or {}),
            datetime.now(timezone.utc).isoformat(),
            executed_by
        ))

        return cursor.lastrowid


def update_research_run(
    run_id, status, metrics=None, results=None,
    error_message=None
):
    with get_connection() as connection:
        connection.execute("""
            UPDATE research_runs
            SET status = ?,
                metrics_json = COALESCE(?, metrics_json),
                results_json = COALESCE(?, results_json),
                error_message = ?,
                completed_at = ?
            WHERE id = ?
        """, (
            status,
            json.dumps(metrics) if metrics is not None else None,
            json.dumps(results) if results is not None else None,
            error_message,
            datetime.now(timezone.utc).isoformat(),
            run_id
        ))


def _format_research_run(row):
    if not row:
        return None

    item = dict(row)

    for field in ("parameters_json", "metrics_json", "results_json"):
        try:
            item[field.replace("_json", "")] = json.loads(
                item.pop(field) or "{}"
            )
        except (json.JSONDecodeError, TypeError):
            item[field.replace("_json", "")] = {}

    return item


def get_research_runs(limit=50):
    limit = max(1, min(int(limit), 200))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT r.*, e.slug AS experiment_slug,
                   e.name AS experiment_name
            FROM research_runs r
            JOIN research_experiments e ON e.id = r.experiment_id
            ORDER BY r.id DESC
            LIMIT ?
        """, (limit,)).fetchall()

        return [_format_research_run(row) for row in rows]


def get_research_run(run_id):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT r.*, e.slug AS experiment_slug,
                   e.name AS experiment_name
            FROM research_runs r
            JOIN research_experiments e ON e.id = r.experiment_id
            WHERE r.id = ?
        """, (run_id,)).fetchone()

        return _format_research_run(row)

# DRIFT MONITOR HISTORY

def save_drift_monitor_run(user_id, scope, status, metrics, results):
    created_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO drift_monitor_runs (
                user_id, scope, status, metrics_json,
                results_json, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            scope,
            status,
            json.dumps(metrics),
            json.dumps(results),
            created_at,
        ))

        return {
            "id": cursor.lastrowid,
            "user_id": user_id,
            "scope": scope,
            "status": status,
            "metrics": metrics,
            "results": results,
            "created_at": created_at,
        }



# RESILIENCE LAB HISTORY

def save_resilience_run(
    user_id, scenario, status, duration_ms,
    recovery_ms, metrics, results, error_message=None
):
    created_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO resilience_runs (
                user_id, scenario, status, duration_ms,
                recovery_ms, metrics_json, results_json,
                error_message, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            scenario,
            status,
            duration_ms,
            recovery_ms,
            json.dumps(metrics),
            json.dumps(results),
            error_message,
            created_at,
        ))

        return {
            "id": cursor.lastrowid,
            "user_id": user_id,
            "scenario": scenario,
            "status": status,
            "duration_ms": duration_ms,
            "recovery_ms": recovery_ms,
            "metrics": metrics,
            "results": results,
            "error_message": error_message,
            "created_at": created_at,
        }


def get_resilience_runs(user_id, limit=20):
    limit = max(1, min(int(limit), 100))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT id, user_id, scenario, status, duration_ms,
                   recovery_ms, metrics_json, results_json,
                   error_message, created_at
            FROM resilience_runs
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ?
        """, (user_id, limit)).fetchall()

        runs = []
        for row in rows:
            item = dict(row)
            try:
                item["metrics"] = json.loads(item.pop("metrics_json"))
                item["results"] = json.loads(item.pop("results_json"))
            except (json.JSONDecodeError, TypeError):
                continue
            runs.append(item)

        return runs

def get_drift_monitor_runs(user_id, scope, limit=20):
    limit = max(1, min(int(limit), 100))

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT id, user_id, scope, status, metrics_json,
                   results_json, created_at
            FROM drift_monitor_runs
            WHERE user_id = ? AND scope = ?
            ORDER BY id DESC
            LIMIT ?
        """, (user_id, scope, limit)).fetchall()

        runs = []
        for row in rows:
            item = dict(row)
            try:
                item["metrics"] = json.loads(item.pop("metrics_json"))
                item["results"] = json.loads(item.pop("results_json"))
            except (json.JSONDecodeError, TypeError):
                continue
            runs.append(item)

        return runs



# RISK POLICY RULES: DATABASE OPERATIONS

def _risk_rule_snapshot(row):
    if row is None:
        return None

    item = dict(row)
    try:
        item["value"] = json.loads(item.pop("value_json"))
    except (json.JSONDecodeError, TypeError):
        item["value"] = None

    item["enabled"] = bool(item["enabled"])
    return item


def _record_risk_rule_history(
    connection, rule_id, event_type, actor_id, snapshot
):
    connection.execute("""
        INSERT INTO risk_rule_history (
            rule_id, event_type, actor_id, snapshot_json, created_at
        )
        VALUES (?, ?, ?, ?, ?)
    """, (
        rule_id,
        event_type,
        actor_id,
        json.dumps(snapshot, default=str),
        datetime.now(timezone.utc).isoformat(),
    ))


def create_risk_policy_rule(
    name, description, field, operator, value,
    action, priority, created_by
):
    now = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO risk_policy_rules (
                name, description, field, operator, value_json,
                action, priority, enabled, created_by, updated_by,
                created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
        """, (
            name, description, field, operator,
            json.dumps(value), action, priority,
            created_by, created_by, now, now,
        ))

        rule_id = cursor.lastrowid

        row = connection.execute("""
            SELECT * FROM risk_policy_rules WHERE id = ?
        """, (rule_id,)).fetchone()

        snapshot = _risk_rule_snapshot(row)
        _record_risk_rule_history(
            connection, rule_id, "CREATED", created_by, snapshot
        )

        return snapshot


def get_risk_policy_rules(include_disabled=True):
    query = "SELECT * FROM risk_policy_rules"
    if not include_disabled:
        query += " WHERE enabled = 1"
    query += " ORDER BY priority ASC, id ASC"

    with get_connection() as connection:
        rows = connection.execute(query).fetchall()
        return [_risk_rule_snapshot(row) for row in rows]


def get_risk_policy_rule(rule_id):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT * FROM risk_policy_rules WHERE id = ?
        """, (rule_id,)).fetchone()

        return _risk_rule_snapshot(row)


def update_risk_policy_rule(rule_id, updates, updated_by):
    allowed = {
        "name", "description", "field", "operator",
        "value", "action", "priority", "enabled",
    }

    if not updates or not set(updates).issubset(allowed):
        raise ValueError("Invalid risk rule update fields.")

    with get_connection() as connection:
        existing = connection.execute("""
            SELECT * FROM risk_policy_rules WHERE id = ?
        """, (rule_id,)).fetchone()

        if existing is None:
            return None

        old_snapshot = _risk_rule_snapshot(existing)
        assignments = []
        values = []

        for key, value in updates.items():
            if key == "value":
                assignments.append("value_json = ?")
                values.append(json.dumps(value))
            elif key == "enabled":
                assignments.append("enabled = ?")
                values.append(int(bool(value)))
            else:
                assignments.append(f"{key} = ?")
                values.append(value)

        assignments.extend(["updated_by = ?", "updated_at = ?"])
        values.extend([
            updated_by,
            datetime.now(timezone.utc).isoformat(),
            rule_id,
        ])

        connection.execute(
            f"UPDATE risk_policy_rules SET {', '.join(assignments)} "
            "WHERE id = ?",
            values,
        )

        updated = connection.execute("""
            SELECT * FROM risk_policy_rules WHERE id = ?
        """, (rule_id,)).fetchone()

        new_snapshot = _risk_rule_snapshot(updated)

        _record_risk_rule_history(
            connection, rule_id, "UPDATED", updated_by,
            {"before": old_snapshot, "after": new_snapshot},
        )

        return new_snapshot


def delete_risk_policy_rule(rule_id, deleted_by):
    with get_connection() as connection:
        row = connection.execute("""
            SELECT * FROM risk_policy_rules WHERE id = ?
        """, (rule_id,)).fetchone()

        if row is None:
            return False

        snapshot = _risk_rule_snapshot(row)

        _record_risk_rule_history(
            connection, rule_id, "DELETED", deleted_by, snapshot
        )

        connection.execute("""
            DELETE FROM risk_policy_rules WHERE id = ?
        """, (rule_id,))

        return True


def get_risk_rule_history(rule_id=None, limit=50):
    limit = max(1, min(int(limit), 200))

    with get_connection() as connection:
        if rule_id is None:
            rows = connection.execute("""
                SELECT * FROM risk_rule_history
                ORDER BY id DESC LIMIT ?
            """, (limit,)).fetchall()
        else:
            rows = connection.execute("""
                SELECT * FROM risk_rule_history
                WHERE rule_id = ?
                ORDER BY id DESC LIMIT ?
            """, (rule_id, limit)).fetchall()

        history = []
        for row in rows:
            item = dict(row)
            try:
                item["snapshot"] = json.loads(
                    item.pop("snapshot_json")
                )
            except (json.JSONDecodeError, TypeError):
                item["snapshot"] = None
            history.append(item)

        return history


# DT-UPI: persistent admin compliance review checklist
_COMPLIANCE_REVIEW_ITEMS = (
    ("access_control", "Access Control Review", "Verify privileged roles and access boundaries."),
    ("data_protection", "Data Protection", "Review sensitive-data handling and storage controls."),
    ("audit_trail", "Audit Trail Management", "Review event coverage, retention, and traceability."),
    ("database_security", "Database Security", "Review database access and backup safeguards."),
    ("identity_verification", "Identity Verification", "Review authentication and session safeguards."),
)

def _ensure_compliance_reviews(connection):
    connection.execute("""
        CREATE TABLE IF NOT EXISTS compliance_reviews (
            review_key TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'PENDING',
            notes TEXT,
            reviewed_by_user_id INTEGER,
            reviewed_by_name TEXT,
            reviewed_at TEXT,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
        )
    """)
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()
    for key, title, description in _COMPLIANCE_REVIEW_ITEMS:
        connection.execute("""
            INSERT OR IGNORE INTO compliance_reviews
            (review_key, title, description, status, updated_at)
            VALUES (?, ?, ?, 'PENDING', ?)
        """, (key, title, description, now))
    connection.commit()

def get_compliance_reviews():
    with get_connection() as connection:
        _ensure_compliance_reviews(connection)
        rows = connection.execute("""
            SELECT review_key, title, description, status, notes,
                   reviewed_by_user_id, reviewed_by_name, reviewed_at, updated_at
            FROM compliance_reviews ORDER BY rowid
        """).fetchall()
        return [dict(row) for row in rows]

def update_compliance_review(review_key, status, notes, actor_id, actor_name):
    from datetime import datetime, timezone
    if status not in ("PENDING", "IN_REVIEW", "REVIEWED"):
        raise ValueError("Invalid compliance review status.")
    with get_connection() as connection:
        _ensure_compliance_reviews(connection)
        exists = connection.execute(
            "SELECT 1 FROM compliance_reviews WHERE review_key = ?", (review_key,)
        ).fetchone()
        if not exists:
            return None
        now = datetime.now(timezone.utc).isoformat()
        reviewed = status == "REVIEWED"
        connection.execute("""
            UPDATE compliance_reviews
            SET status = ?, notes = ?, reviewed_by_user_id = ?,
                reviewed_by_name = ?, reviewed_at = ?, updated_at = ?
            WHERE review_key = ?
        """, (
            status, notes, actor_id if reviewed else None,
            actor_name if reviewed else None, now if reviewed else None,
            now, review_key
        ))
        row = connection.execute(
            "SELECT * FROM compliance_reviews WHERE review_key = ?", (review_key,)
        ).fetchone()
        return dict(row)
