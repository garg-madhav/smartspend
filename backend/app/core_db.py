"""Core SmartSpend writes in Python: expenses, approvals, payments,
reimbursements and cash advances. Same rules as the TypeScript originals:
membership/role checks, optimistic locking, idempotency, audit logs,
integer paise, separate expense/payment/allocation/reimbursement/approval.
"""
from __future__ import annotations

import json

from . import logic
from .db import connect, new_id, require_member

APPROVER_ROLES = {"OWNER", "ADMIN", "FINANCE_MANAGER", "APPROVER"}


def _audit(conn, workspace_id, actor_id, action, entity_type, entity_id, metadata):
    conn.execute(
        'INSERT INTO "AuditLog" (id, "workspaceId", "actorId", action, "entityType", '
        '"entityId", metadata, "createdAt") VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, now())',
        (new_id(), workspace_id, actor_id, action, entity_type, entity_id, json.dumps(metadata)),
    )


def create_expense(user_id: str, data: dict) -> dict:
    workspace_id = data["workspace_id"]
    with connect() as conn:
        require_member(conn, user_id, workspace_id)
        existing = conn.execute(
            'SELECT * FROM "Expense" WHERE "workspaceId" = %s AND "clientId" = %s',
            (workspace_id, data["client_id"]),
        ).fetchone()
        if existing:
            return existing  # idempotent offline-sync retry
        if data.get("category_id"):
            category = conn.execute(
                'SELECT id FROM "Category" WHERE id = %s AND "workspaceId" = %s',
                (data["category_id"], workspace_id),
            ).fetchone()
            if not category:
                raise ValueError("Category does not belong to this workspace")
        settings = conn.execute(
            'SELECT * FROM "WorkspaceSettings" WHERE "workspaceId" = %s', (workspace_id,)
        ).fetchone()
        estimate = None
        if data.get("distance_meters"):
            estimate = logic.estimate_fare_paise(
                data["distance_meters"],
                settings["fareBasePaise"] if settings else 3000,
                settings["farePerKmPaise"] if settings else 1500,
            )
        expense = conn.execute(
            'INSERT INTO "Expense" (id, "workspaceId", "submittedById", "clientId", merchant, '
            'description, "categoryId", "journeyFrom", "journeyTo", "distanceMeters", '
            '"estimatedFarePaise", "expenseDate", currency, "claimedAmountPaise", status, '
            'version, "createdAt", "updatedAt") VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, '
            "%s, %s, %s, %s, %s, 'PENDING'::\"ExpenseStatus\", 1, now(), now()) RETURNING *",
            (new_id(), workspace_id, user_id, data["client_id"], data.get("merchant"),
             data["description"], data.get("category_id"), data.get("journey_from"),
             data.get("journey_to"), data.get("distance_meters"), estimate,
             data["expense_date"], data.get("currency", "INR"), data["claimed_amount_paise"]),
        ).fetchone()
        receipt_ids = data.get("receipt_ids") or []
        if receipt_ids:
            result = conn.execute(
                'UPDATE "Receipt" SET "expenseId" = %s WHERE id = ANY(%s) AND "workspaceId" = %s '
                'AND "uploadedById" = %s AND "expenseId" IS NULL AND status = \'UPLOADED\'::"ReceiptStatus"',
                (expense["id"], receipt_ids, workspace_id, user_id),
            )
            if result.rowcount != len(receipt_ids):
                conn.rollback()
                raise ValueError("One or more receipts could not be attached")
        _audit(conn, workspace_id, user_id, "expense.created", "Expense", expense["id"],
               {"claimedAmountPaise": data["claimed_amount_paise"]})
        conn.commit()
        return expense


def decide_expense(actor_id: str, workspace_id: str, expense_id: str,
                   approved_paise: int, expected_version: int, note: str | None = None) -> dict:
    with connect() as conn:
        member = require_member(conn, actor_id, workspace_id)
        if member["role"] not in APPROVER_ROLES:
            raise PermissionError("Approver permission required")
        expense = conn.execute(
            'SELECT * FROM "Expense" WHERE id = %s AND "workspaceId" = %s FOR UPDATE',
            (expense_id, workspace_id),
        ).fetchone()
        if expense is None:
            raise LookupError("Expense not found")
        if expense["submittedById"] == actor_id and member["role"] != "OWNER":
            raise PermissionError("You cannot approve your own expense")
        if expense["status"] != "PENDING":
            raise ValueError("This expense has already been decided")
        if approved_paise > expense["claimedAmountPaise"]:
            raise ValueError("Approved amount cannot exceed the claimed amount")
        status = logic.approval_status(expense["claimedAmountPaise"], approved_paise)
        updated = conn.execute(
            'UPDATE "Expense" SET status = %s::"ExpenseStatus", "approvedAmountPaise" = %s, '
            'version = version + 1, "updatedAt" = now() '
            'WHERE id = %s AND "workspaceId" = %s AND status = \'PENDING\'::"ExpenseStatus" '
            "AND version = %s RETURNING *",
            (status, approved_paise, expense_id, workspace_id, expected_version),
        ).fetchone()
        if updated is None:
            conn.rollback()
            raise ValueError("Someone else just decided this expense — refresh and check")
        conn.execute(
            'INSERT INTO "ExpenseApprovalHistory" (id, "workspaceId", "expenseId", "actorId", '
            'action, "approvedAmountPaise", note, "createdAt") '
            "VALUES (%s, %s, %s, %s, %s::\"ApprovalAction\", %s, %s, now())",
            (new_id(), workspace_id, expense_id, actor_id, status, approved_paise, note),
        )
        _audit(conn, workspace_id, actor_id, f"expense.{status.lower()}", "Expense", expense_id,
               {"claimedAmountPaise": expense["claimedAmountPaise"],
                "approvedAmountPaise": approved_paise})
        conn.commit()
        return updated


def record_payments(actor_id: str, workspace_id: str, expense_id: str, allocations: list[dict]) -> dict:
    with connect() as conn:
        require_member(conn, actor_id, workspace_id)
        expense = conn.execute(
            'SELECT * FROM "Expense" WHERE id = %s AND "workspaceId" = %s',
            (expense_id, workspace_id),
        ).fetchone()
        if expense is None:
            raise LookupError("Expense not found")
        for alloc in allocations:
            if alloc["source"] == "PERSONAL":
                payer_id = alloc.get("payer_user_id") or actor_id
                payer = conn.execute(
                    'SELECT id FROM "WorkspaceMember" WHERE "workspaceId" = %s AND "userId" = %s',
                    (workspace_id, payer_id),
                ).fetchone()
                if not payer:
                    raise ValueError("Payer is not a member of this workspace")
        existing = conn.execute(
            'SELECT COALESCE(SUM("amountPaise"), 0) AS total FROM "PaymentAllocation" '
            'WHERE "workspaceId" = %s AND "expenseId" = %s',
            (workspace_id, expense_id),
        ).fetchone()["total"]
        new_total = sum(a["amount_paise"] for a in allocations)
        if any(a["amount_paise"] <= 0 for a in allocations) or existing + new_total > expense["claimedAmountPaise"]:
            raise ValueError("Allocations cannot exceed the claimed amount")
        created = []
        for alloc in allocations:
            payment = conn.execute(
                'INSERT INTO "Payment" (id, "workspaceId", source, "payerUserId", method, '
                '"amountPaise", reference, "createdById", "createdAt") '
                "VALUES (%s, %s, %s::\"FundingSource\", %s, %s::\"PaymentMethod\", %s, %s, %s, now()) RETURNING *",
                (new_id(), workspace_id, alloc["source"],
                 (alloc.get("payer_user_id") or actor_id) if alloc["source"] == "PERSONAL" else None,
                 alloc["method"], alloc["amount_paise"], alloc.get("reference"), actor_id),
            ).fetchone()
            allocation = conn.execute(
                'INSERT INTO "PaymentAllocation" (id, "workspaceId", "paymentId", "expenseId", '
                '"amountPaise", "createdAt") VALUES (%s, %s, %s, %s, %s, now()) RETURNING *',
                (new_id(), workspace_id, payment["id"], expense_id, alloc["amount_paise"]),
            ).fetchone()
            created.append({**allocation, "payment": payment})
        _audit(conn, workspace_id, actor_id, "expense.payments_recorded", "Expense", expense_id,
               {"allocations": len(allocations)})
        conn.commit()
        return {"allocations": created}


def pay_reimbursement(actor_id: str, workspace_id: str, reimbursement_id: str,
                      amount_paise: int, method: str, reference: str | None = None) -> dict:
    with connect() as conn:
        require_member(conn, actor_id, workspace_id, finance=True)
        row = conn.execute(
            'SELECT * FROM "Reimbursement" WHERE id = %s AND "workspaceId" = %s FOR UPDATE',
            (reimbursement_id, workspace_id),
        ).fetchone()
        if row is None:
            raise LookupError("Reimbursement not found")
        paid = conn.execute(
            'SELECT COALESCE(SUM("amountPaise"), 0) AS total FROM "ReimbursementPayment" '
            'WHERE "reimbursementId" = %s',
            (reimbursement_id,),
        ).fetchone()["total"]
        if amount_paise <= 0 or amount_paise > row["amountPaise"] - paid:
            raise ValueError("Payment exceeds the remaining reimbursement amount")
        payment = conn.execute(
            'INSERT INTO "ReimbursementPayment" (id, "workspaceId", "reimbursementId", '
            '"amountPaise", method, reference, "paidById", "createdAt") '
            "VALUES (%s, %s, %s, %s, %s::\"PaymentMethod\", %s, %s, now()) RETURNING *",
            (new_id(), workspace_id, reimbursement_id, amount_paise, method, reference, actor_id),
        ).fetchone()
        new_paid = paid + amount_paise
        status = "PAID" if new_paid >= row["amountPaise"] else "PARTIALLY_PAID"
        conn.execute(
            'UPDATE "Reimbursement" SET status = %s::"ReimbursementStatus", "updatedAt" = now() WHERE id = %s',
            (status, reimbursement_id),
        )
        _audit(conn, workspace_id, actor_id, "reimbursement.paid", "Reimbursement",
               reimbursement_id, {"amountPaise": amount_paise, "method": method})
        conn.commit()
        return payment


def create_cash_advance(actor_id: str, workspace_id: str, received_by_id: str,
                        amount_paise: int, purpose: str) -> dict:
    with connect() as conn:
        require_member(conn, actor_id, workspace_id, finance=True)
        receiver = conn.execute(
            'SELECT id FROM "WorkspaceMember" WHERE "workspaceId" = %s AND "userId" = %s',
            (workspace_id, received_by_id),
        ).fetchone()
        if not receiver:
            raise ValueError("Receiver is not a member of this workspace")
        advance = conn.execute(
            'INSERT INTO "CashAdvance" (id, "workspaceId", "givenById", "receivedById", '
            '"amountPaise", purpose, status, "createdAt") '
            "VALUES (%s, %s, %s, %s, %s, %s, 'OPEN'::\"CashAdvanceStatus\", now()) RETURNING *",
            (new_id(), workspace_id, actor_id, received_by_id, amount_paise, purpose),
        ).fetchone()
        _audit(conn, workspace_id, actor_id, "cash_advance.created", "CashAdvance", advance["id"],
               {"amountPaise": amount_paise, "receivedById": received_by_id})
        conn.commit()
        return advance
