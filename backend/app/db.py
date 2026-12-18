"""Python database writes against the same PostgreSQL the website uses.

Every write re-checks workspace membership and role in Python — the
frontend's word is never trusted. Money stays integer paise.
"""
from __future__ import annotations

import os
import secrets
import string
from datetime import datetime, timezone

import psycopg
from psycopg.rows import dict_row

from . import logic

FINANCE_ROLES = {"OWNER", "ADMIN", "FINANCE_MANAGER"}


def connect() -> psycopg.Connection:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not set for the Python backend")
    return psycopg.connect(url, row_factory=dict_row)


def new_id() -> str:
    # cuid-like opaque id; the database only needs uniqueness.
    alphabet = string.ascii_lowercase + string.digits
    return "c" + "".join(secrets.choice(alphabet) for _ in range(24))


def require_member(conn, user_id: str, workspace_id: str, finance: bool = False) -> dict:
    row = conn.execute(
        'SELECT * FROM "WorkspaceMember" WHERE "userId" = %s AND "workspaceId" = %s',
        (user_id, workspace_id),
    ).fetchone()
    if row is None:
        raise PermissionError("Not a workspace member")
    if finance and row["role"] not in FINANCE_ROLES:
        raise PermissionError("Finance permission required")
    return row


def record_sponsorship_receipt(user_id: str, workspace_id: str, sponsorship_id: str, amount_paise: int) -> dict:
    if amount_paise <= 0:
        raise ValueError("Amount must be positive")
    with connect() as conn:
        require_member(conn, user_id, workspace_id, finance=True)
        row = conn.execute(
            'SELECT * FROM "Sponsorship" WHERE id = %s AND "workspaceId" = %s FOR UPDATE',
            (sponsorship_id, workspace_id),
        ).fetchone()
        if row is None:
            raise LookupError("Sponsorship not found")
        received = row["receivedPaise"] + amount_paise
        status = logic.sponsorship_status(row["promisedPaise"], received)
        updated = conn.execute(
            'UPDATE "Sponsorship" SET "receivedPaise" = %s, status = %s::"SponsorshipStatus", '
            '"updatedAt" = now() WHERE id = %s RETURNING *',
            (received, status, sponsorship_id),
        ).fetchone()
        conn.commit()
        return updated


def record_due_payment(user_id: str, workspace_id: str, due_id: str, amount_paise: int) -> dict:
    if amount_paise <= 0:
        raise ValueError("Amount must be positive")
    with connect() as conn:
        require_member(conn, user_id, workspace_id, finance=True)
        row = conn.execute(
            'SELECT * FROM "MembershipDue" WHERE id = %s AND "workspaceId" = %s FOR UPDATE',
            (due_id, workspace_id),
        ).fetchone()
        if row is None:
            raise LookupError("Due not found")
        if row["status"] == "WAIVED":
            raise ValueError("This due was waived")
        paid = min(row["paidPaise"] + amount_paise, row["amountPaise"])
        status = logic.due_status(row["amountPaise"], paid)
        updated = conn.execute(
            'UPDATE "MembershipDue" SET "paidPaise" = %s, status = %s::"DueStatus", '
            '"updatedAt" = now() WHERE id = %s RETURNING *',
            (paid, status, due_id),
        ).fetchone()
        conn.commit()
        return updated


def settle_split(user_id: str, workspace_id: str, split_id: str) -> dict:
    with connect() as conn:
        require_member(conn, user_id, workspace_id)
        row = conn.execute(
            'SELECT s.*, e."submittedById" AS payer_id FROM "ExpenseSplit" s '
            'JOIN "Expense" e ON e.id = s."expenseId" '
            'WHERE s.id = %s AND s."workspaceId" = %s FOR UPDATE OF s',
            (split_id, workspace_id),
        ).fetchone()
        if row is None:
            raise LookupError("Split not found")
        if row["userId"] != user_id and row["payer_id"] != user_id:
            raise PermissionError("Only the member who owes, or who paid, can settle this share")
        updated = conn.execute(
            'UPDATE "ExpenseSplit" SET status = \'SETTLED\'::"SplitStatus", "settledAt" = now(), '
            '"updatedAt" = now() WHERE id = %s RETURNING *',
            (split_id,),
        ).fetchone()
        conn.commit()
        return updated


def create_event(user_id: str, workspace_id: str, data: dict) -> dict:
    with connect() as conn:
        require_member(conn, user_id, workspace_id, finance=True)
        row = conn.execute(
            'INSERT INTO "ClubEvent" (id, "workspaceId", name, description, venue, "startsOn", '
            '"endsOn", "budgetPaise", status, "createdAt", "updatedAt") '
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'PLANNING'::\"ClubEventStatus\", now(), now()) RETURNING *",
            (new_id(), workspace_id, data["name"], data.get("description"), data.get("venue"),
             data["starts_on"], data.get("ends_on"), data.get("budget_paise", 0)),
        ).fetchone()
        conn.commit()
        return row


def create_dues_for_all_members(user_id: str, workspace_id: str, period_label: str, amount_paise: int) -> dict:
    if amount_paise <= 0:
        raise ValueError("Amount must be positive")
    with connect() as conn:
        require_member(conn, user_id, workspace_id, finance=True)
        members = conn.execute(
            'SELECT "userId" FROM "WorkspaceMember" WHERE "workspaceId" = %s', (workspace_id,)
        ).fetchall()
        created = 0
        for member in members:
            result = conn.execute(
                'INSERT INTO "MembershipDue" (id, "workspaceId", "userId", "periodLabel", '
                '"amountPaise", "paidPaise", status, "createdAt", "updatedAt") '
                "VALUES (%s, %s, %s, %s, %s, 0, 'PENDING'::\"DueStatus\", now(), now()) "
                'ON CONFLICT ("workspaceId", "userId", "periodLabel") DO NOTHING',
                (new_id(), workspace_id, member["userId"], period_label, amount_paise),
            )
            created += result.rowcount
        conn.commit()
        return {"created": created, "members": len(members)}


def jsonable(row: dict) -> dict:
    out = {}
    for key, value in row.items():
        if isinstance(value, datetime):
            out[key] = value.astimezone(timezone.utc).isoformat()
        else:
            out[key] = value
    return out
