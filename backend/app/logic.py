"""SmartSpend core business logic — Python is the source of truth.

Money is always integer paise. Expense, payment, allocation,
reimbursement, approval and ledger stay separate concepts.
"""
from __future__ import annotations

import re
from datetime import date, timedelta


# --- Money -----------------------------------------------------------------

def rupees_to_paise(raw: str) -> int:
    cleaned = raw.strip().replace(",", "").removeprefix("₹")
    if not re.fullmatch(r"\d+(\.\d{1,2})?", cleaned):
        raise ValueError("Enter an amount like 250 or 250.50")
    rupees, _, fraction = cleaned.partition(".")
    return int(rupees) * 100 + int(fraction.ljust(2, "0") or 0)


def format_inr(paise: int) -> str:
    sign = "-" if paise < 0 else ""
    rupees, remainder = divmod(abs(paise), 100)
    return f"{sign}₹{rupees:,}.{remainder:02d}"


def reimbursement_due_paise(approved: int, personally_paid: int, already_reimbursed: int = 0) -> int:
    """Approved amount caps what the organisation owes the payer."""
    return max(0, min(approved, personally_paid) - already_reimbursed)


def cash_advance_remaining_paise(advance: int, confirmed_settlements: list[int]) -> int:
    return advance - sum(confirmed_settlements)


# --- Approvals & allocations ----------------------------------------------

def approval_status(claimed: int, approved: int | None) -> str:
    if approved is None:
        return "PENDING"
    if approved <= 0:
        return "REJECTED"
    if approved < claimed:
        return "PARTIALLY_APPROVED"
    return "APPROVED"


def allocations_valid(claimed: int, allocations: list[int]) -> bool:
    return all(a > 0 for a in allocations) and sum(allocations) <= claimed


# --- Cash verification ------------------------------------------------------

def estimate_fare_paise(distance_meters: int, base_paise: int = 3000, per_km_paise: int = 1500) -> int:
    return base_paise + round(distance_meters / 1000 * per_km_paise)


def verification_flags(*, claimed: int, estimated_fare: int | None, has_evidence: bool,
                       journey_missing: bool) -> list[str]:
    flags: list[str] = []
    if estimated_fare and claimed > estimated_fare * 1.25:
        flags.append("OVER_FARE_ESTIMATE")
    if not has_evidence and claimed >= 50000:
        flags.append("NO_EVIDENCE")
    if journey_missing:
        flags.append("MISSING_JOURNEY")
    if claimed % 10000 == 0 and claimed >= 50000:
        flags.append("ROUND_AMOUNT_PATTERN")
    return flags


# --- Accounting -------------------------------------------------------------

def journal_balanced(lines: list[dict]) -> bool:
    if len(lines) < 2:
        return False
    debits = credits = 0
    for line in lines:
        debit, credit = line.get("debit_paise", 0), line.get("credit_paise", 0)
        if debit < 0 or credit < 0 or (debit > 0) == (credit > 0):
            return False
        debits += debit
        credits += credit
    return debits == credits and debits > 0


# --- Splits & settle-up (Phase 10) ------------------------------------------

def equal_shares(total_paise: int, member_count: int) -> list[int]:
    if member_count <= 0:
        return []
    base, remainder = divmod(total_paise, member_count)
    return [base + (1 if i < remainder else 0) for i in range(member_count)]


def settle_up_balances(splits: list[dict]) -> list[dict]:
    balances: dict[str, dict] = {}

    def entry(user_id: str) -> dict:
        return balances.setdefault(user_id, {
            "user_id": user_id, "owed_to_them_paise": 0,
            "they_owe_paise": 0, "net_paise": 0,
        })

    for split in splits:
        if split["status"] != "OPEN" or split["payer_id"] == split["user_id"]:
            continue
        entry(split["payer_id"])["owed_to_them_paise"] += split["share_paise"]
        entry(split["user_id"])["they_owe_paise"] += split["share_paise"]
    for balance in balances.values():
        balance["net_paise"] = balance["owed_to_them_paise"] - balance["they_owe_paise"]
    return sorted(balances.values(), key=lambda b: -b["net_paise"])


def next_run_date(from_date: date, frequency: str) -> date:
    if frequency == "WEEKLY":
        return from_date + timedelta(days=7)
    if frequency == "YEARLY":
        return from_date.replace(year=from_date.year + 1)
    month = from_date.month % 12 + 1
    year = from_date.year + (1 if from_date.month == 12 else 0)
    day = min(from_date.day, [31, 29 if year % 4 == 0 and (year % 100 != 0 or year % 400 == 0) else 28,
                              31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1])
    return date(year, month, day)


def is_over_policy_limit(claimed: int, limit: int | None) -> bool:
    return bool(limit and limit > 0 and claimed > limit)


# --- College club (Phase 11) -------------------------------------------------

def sponsorship_status(promised: int, received: int) -> str:
    if received <= 0:
        return "PROMISED"
    return "RECEIVED" if received >= promised else "PARTIALLY_RECEIVED"


def due_status(amount: int, paid: int, waived: bool = False) -> str:
    if waived:
        return "WAIVED"
    if paid <= 0:
        return "PENDING"
    return "PAID" if paid >= amount else "PARTIALLY_PAID"


def event_summary(budget_paise: int, expenses: list[dict], sponsorships: list[dict]) -> dict:
    approved_spend = sum(e.get("approved_amount_paise") or 0 for e in expenses)
    pending_spend = sum(e["claimed_amount_paise"] for e in expenses if e["status"] == "PENDING")
    promised = sum(s["promised_paise"] for s in sponsorships)
    received = sum(s["received_paise"] for s in sponsorships)
    return {
        "budget_paise": budget_paise,
        "approved_spend_paise": approved_spend,
        "pending_spend_paise": pending_spend,
        "sponsorship_promised_paise": promised,
        "sponsorship_received_paise": received,
        "net_paise": received - approved_spend,
        "budget_used_percent": round(approved_spend / budget_paise * 100) if budget_paise else 0,
        "over_budget": bool(budget_paise and approved_spend > budget_paise),
    }


def dues_summary(dues: list[dict]) -> dict:
    active = [d for d in dues if d["status"] != "WAIVED"]
    return {
        "total_due_paise": sum(d["amount_paise"] for d in active),
        "collected_paise": sum(min(d["paid_paise"], d["amount_paise"]) for d in active),
        "pending_members": sum(1 for d in active if d["paid_paise"] < d["amount_paise"]),
        "paid_members": sum(1 for d in active if d["paid_paise"] >= d["amount_paise"]),
    }


def upi_pay_link(upi_id: str, name: str, amount_paise: int, note: str) -> str:
    """Build a UPI deep link (upi://pay) so anyone can pay in one tap.
    Amount is integer paise, converted exactly to rupees with 2 decimals."""
    from urllib.parse import quote
    rupees = f"{amount_paise // 100}.{amount_paise % 100:02d}"
    return (f"upi://pay?pa={quote(upi_id)}&pn={quote(name)}"
            f"&am={rupees}&cu=INR&tn={quote(note)}")

def gst_input_credit(expenses: list[dict]) -> dict:
    """GST paid on approved expenses = input credit the business can claim.
    Only approved expenses with GST recorded count; pending/rejected do not."""
    rows = [e for e in expenses if e.get("status") in ("APPROVED", "PARTIALLY_APPROVED") and e.get("gst_paise")]
    return {"count": len(rows), "total_gst_paise": sum(e["gst_paise"] for e in rows)}

def duplicate_suspects(expenses: list[dict]) -> list[dict]:
    """Same submitter + same amount + same merchant (case-insensitive) within
    7 days = possible duplicate claim. A prompt to check, never an accusation."""
    out = []
    for i, a in enumerate(expenses):
        for b in expenses[i + 1:]:
            if (a["submitted_by_id"] == b["submitted_by_id"]
                    and a["claimed_amount_paise"] == b["claimed_amount_paise"]
                    and (a.get("merchant") or "").strip().lower() == (b.get("merchant") or "").strip().lower()
                    and (a.get("merchant") or "").strip()
                    and abs(a["expense_date_ts"] - b["expense_date_ts"]) <= 7 * 86400):
                out.append({"a": a["id"], "b": b["id"]})
    return out

def approval_reminders(expenses: list[dict], now_ts: int, stale_days: int = 3) -> list[dict]:
    """Pending claims older than stale_days that approvers may have forgotten."""
    return [{"id": e["id"], "days_waiting": (now_ts - e["created_at_ts"]) // 86400}
            for e in expenses if e.get("status") == "PENDING"
            and now_ts - e["created_at_ts"] >= stale_days * 86400]

def otp_valid(code_hash: str, stored_hash: str, expires_at_ts: int, now_ts: int, attempts: int, used: bool) -> tuple[bool, str]:
    """OTP rules: 10-minute life, max 5 tries, single use, hash must match."""
    if used:
        return False, "This code was already used. Request a new one."
    if now_ts > expires_at_ts:
        return False, "This code has expired. Request a new one."
    if attempts >= 5:
        return False, "Too many wrong tries. Request a new code."
    if code_hash != stored_hash:
        return False, "Wrong code. Please check and try again."
    return True, "Verified"


def new_password_ok(password: str) -> bool:
    """Password rule for register + reset: 8 to 128 characters."""
    return 8 <= len(password) <= 128
