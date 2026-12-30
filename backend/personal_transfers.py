"""Atomic personal demo-wallet transfers for DT-UPI."""

import sqlite3
import uuid
from decimal import Decimal


from backend.database import DB_PATH


class TransferError(Exception):
    pass


def _connect(db_path=None):
    connection = sqlite3.connect(
        str(db_path or DB_PATH),
        timeout=15,
    )
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_personal_transfer_tables(db_path=None):
    with _connect(db_path) as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS personal_transfers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                transfer_id TEXT NOT NULL UNIQUE,
                sender_user_id INTEGER NOT NULL,
                recipient_user_id INTEGER NOT NULL,
                sender_account_id TEXT NOT NULL,
                recipient_account_id TEXT NOT NULL,
                recipient_upi_id TEXT NOT NULL,
                amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
                idempotency_key TEXT NOT NULL,
                prediction_transaction_id TEXT,
                decision TEXT NOT NULL CHECK (
                    decision IN ('APPROVE', 'REVIEW', 'BLOCK')
                ),
                status TEXT NOT NULL CHECK (
                    status IN (
                        'COMPLETED',
                        'PENDING_REVIEW',
                        'REJECTED',
                        'FAILED'
                    )
                ),
                fraud_probability REAL NOT NULL,
                risk_percentage REAL NOT NULL,
                explanation_json TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(sender_user_id, idempotency_key),
                CHECK(sender_user_id != recipient_user_id),
                FOREIGN KEY(sender_user_id) REFERENCES users(id),
                FOREIGN KEY(recipient_user_id) REFERENCES users(id)
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_personal_transfers_sender
            ON personal_transfers(sender_user_id, id DESC)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_personal_transfers_recipient
            ON personal_transfers(recipient_user_id, id DESC)
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS personal_transfer_ledger (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                transfer_id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                account_id TEXT NOT NULL,
                entry_type TEXT NOT NULL CHECK (
                    entry_type IN ('DEBIT', 'CREDIT')
                ),
                amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
                balance_before_paise INTEGER NOT NULL
                    CHECK (balance_before_paise >= 0),
                balance_after_paise INTEGER NOT NULL
                    CHECK (balance_after_paise >= 0),
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(transfer_id)
                    REFERENCES personal_transfers(transfer_id),
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_personal_transfer_ledger_user
            ON personal_transfer_ledger(user_id, id DESC)
        """)


def get_transfer_accounts(sender_user_id, recipient_upi_id, db_path=None):
    upi_id = str(recipient_upi_id).strip().lower()

    with _connect(db_path) as connection:
        sender = connection.execute("""
            SELECT
                d.user_id, d.account_id, d.upi_id,
                d.simulated_balance, u.full_name
            FROM user_demo_accounts d
            JOIN users u ON u.id = d.user_id
            WHERE d.user_id = ?
              AND u.role = 'simulation_user'
              AND u.status = 'ACTIVE'
        """, (sender_user_id,)).fetchone()

        recipient = connection.execute("""
            SELECT
                d.user_id, d.account_id, d.upi_id,
                d.simulated_balance, u.full_name
            FROM user_demo_accounts d
            JOIN users u ON u.id = d.user_id
            WHERE lower(d.upi_id) = ?
              AND u.role = 'simulation_user'
              AND u.status = 'ACTIVE'
        """, (upi_id,)).fetchone()

        if not sender:
            raise TransferError("Your active demo account was not found.")

        if not recipient:
            raise TransferError("No active DT-UPI demo account matches this UPI ID.")

        if sender["user_id"] == recipient["user_id"]:
            raise TransferError("You cannot transfer money to your own account.")

        return {
            "sender": dict(sender),
            "recipient": dict(recipient),
            "sender_balance_paise": int(
                (Decimal(str(sender["simulated_balance"])) * 100).quantize(
                    Decimal("1")
                )
            ),
            "recipient_balance_paise": int(
                (Decimal(str(recipient["simulated_balance"])) * 100).quantize(
                    Decimal("1")
                )
            ),
        }


def create_personal_transfer(
    sender_user_id,
    recipient_upi_id,
    amount_paise,
    idempotency_key,
    prediction,
    expected_sender_balance_paise,
    expected_recipient_balance_paise,
    db_path=None,
):
    amount_paise = int(amount_paise)
    idempotency_key = str(idempotency_key).strip()
    recipient_upi_id = str(recipient_upi_id).strip().lower()

    if amount_paise <= 0:
        raise TransferError("Transfer amount must be greater than zero.")

    if not idempotency_key or len(idempotency_key) > 100:
        raise TransferError("A valid idempotency key is required.")

    decision = str(prediction.get("decision", "")).upper()
    if decision not in ("APPROVE", "REVIEW", "BLOCK"):
        raise TransferError("The AI model returned an invalid decision.")

    transfer_id = "DTT-" + uuid.uuid4().hex[:16].upper()

    connection = _connect(db_path)
    try:
        connection.execute("BEGIN IMMEDIATE")

        existing = connection.execute("""
            SELECT *
            FROM personal_transfers
            WHERE sender_user_id = ? AND idempotency_key = ?
        """, (sender_user_id, idempotency_key)).fetchone()

        if existing:
            connection.rollback()
            return {
                "duplicate": True,
                "transfer": dict(existing),
            }

        sender = connection.execute("""
            SELECT
                d.user_id, d.account_id, d.simulated_balance,
                u.status, u.role
            FROM user_demo_accounts d
            JOIN users u ON u.id = d.user_id
            WHERE d.user_id = ?
        """, (sender_user_id,)).fetchone()

        recipient = connection.execute("""
            SELECT
                d.user_id, d.account_id, d.simulated_balance,
                d.upi_id, u.status, u.role
            FROM user_demo_accounts d
            JOIN users u ON u.id = d.user_id
            WHERE lower(d.upi_id) = ?
        """, (recipient_upi_id,)).fetchone()

        if not sender or sender["status"] != "ACTIVE" or sender["role"] != "simulation_user":
            raise TransferError("Your active demo account was not found.")

        if not recipient or recipient["status"] != "ACTIVE" or recipient["role"] != "simulation_user":
            raise TransferError("Recipient account is unavailable.")

        if sender["user_id"] == recipient["user_id"]:
            raise TransferError("You cannot transfer money to your own account.")

        sender_before = int(
            (Decimal(str(sender["simulated_balance"])) * 100).quantize(
                Decimal("1")
            )
        )
        recipient_before = int(
            (Decimal(str(recipient["simulated_balance"])) * 100).quantize(
                Decimal("1")
            )
        )

        if (
            sender_before != int(expected_sender_balance_paise)
            or recipient_before != int(expected_recipient_balance_paise)
        ):
            raise TransferError(
                "Account balances changed during processing. Please retry."
            )

        if decision == "BLOCK":
            status = "REJECTED"
        elif decision == "REVIEW":
            status = "PENDING_REVIEW"
        elif sender_before < amount_paise:
            status = "FAILED"
        else:
            status = "COMPLETED"

        connection.execute("""
            INSERT INTO personal_transfers (
                transfer_id,
                sender_user_id,
                recipient_user_id,
                sender_account_id,
                recipient_account_id,
                recipient_upi_id,
                amount_paise,
                idempotency_key,
                prediction_transaction_id,
                decision,
                status,
                fraud_probability,
                risk_percentage,
                explanation_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            transfer_id,
            sender["user_id"],
            recipient["user_id"],
            sender["account_id"],
            recipient["account_id"],
            recipient["upi_id"],
            amount_paise,
            idempotency_key,
            prediction.get("transaction_id"),
            decision,
            status,
            float(prediction.get("fraud_probability", 0)),
            float(prediction.get("risk_percentage", 0)),
            __import__("json").dumps(prediction.get("explanation") or {}),
        ))

        if status == "COMPLETED":
            sender_after = sender_before - amount_paise
            recipient_after = recipient_before + amount_paise

            connection.execute("""
                UPDATE user_demo_accounts
                SET simulated_balance = ?
                WHERE user_id = ?
            """, (sender_after / 100, sender["user_id"]))

            connection.execute("""
                UPDATE user_demo_accounts
                SET simulated_balance = ?
                WHERE user_id = ?
            """, (recipient_after / 100, recipient["user_id"]))

            connection.executemany("""
                INSERT INTO personal_transfer_ledger (
                    transfer_id, user_id, account_id, entry_type,
                    amount_paise, balance_before_paise, balance_after_paise
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """, [
                (
                    transfer_id, sender["user_id"], sender["account_id"],
                    "DEBIT", amount_paise, sender_before, sender_after,
                ),
                (
                    transfer_id, recipient["user_id"], recipient["account_id"],
                    "CREDIT", amount_paise, recipient_before, recipient_after,
                ),
            ])

        saved = connection.execute("""
            SELECT *
            FROM personal_transfers
            WHERE transfer_id = ?
        """, (transfer_id,)).fetchone()

        connection.commit()

        return {
            "duplicate": False,
            "transfer": dict(saved),
        }

    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def get_personal_transfer_history(user_id, limit=100, db_path=None):
    limit = max(1, min(int(limit), 500))

    with _connect(db_path) as connection:
        rows = connection.execute("""
            SELECT
                t.*,
                CASE
                    WHEN t.sender_user_id = ? THEN 'SENT'
                    ELSE 'RECEIVED'
                END AS direction,
                CASE
                    WHEN t.sender_user_id = ? THEN recipient.full_name
                    ELSE sender.full_name
                END AS counterparty_name
            FROM personal_transfers t
            JOIN users sender ON sender.id = t.sender_user_id
            JOIN users recipient ON recipient.id = t.recipient_user_id
            WHERE t.sender_user_id = ? OR t.recipient_user_id = ?
            ORDER BY t.id DESC
            LIMIT ?
        """, (user_id, user_id, user_id, user_id, limit)).fetchall()

        result = []
        for row in rows:
            item = dict(row)
            item["amount"] = item["amount_paise"] / 100
            result.append(item)

        return result
