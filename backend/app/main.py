"""SmartSpend Python API (FastAPI).

The website's business logic lives here, in Python. The Next.js frontend
calls this service when PYTHON_API_URL is set and falls back to its
TypeScript port otherwise, so the site keeps working during migration.
"""
from __future__ import annotations

from datetime import date

from fastapi import FastAPI
from pydantic import BaseModel, Field

from . import logic

app = FastAPI(title="SmartSpend Python API", version="1.0.0")


@app.get("/health")
def health() -> dict:
    return {"ok": True, "service": "smartspend-python", "language": "python"}


class MoneyIn(BaseModel):
    amount: str


@app.post("/money/parse")
def parse_money(body: MoneyIn) -> dict:
    return {"paise": logic.rupees_to_paise(body.amount)}


class ReimbursementIn(BaseModel):
    approved_paise: int
    personally_paid_paise: int
    already_reimbursed_paise: int = 0


@app.post("/reimbursement/due")
def reimbursement_due(body: ReimbursementIn) -> dict:
    return {"due_paise": logic.reimbursement_due_paise(
        body.approved_paise, body.personally_paid_paise, body.already_reimbursed_paise)}


class SplitIn(BaseModel):
    total_paise: int
    member_count: int


@app.post("/splits/equal-shares")
def equal_shares(body: SplitIn) -> dict:
    return {"shares_paise": logic.equal_shares(body.total_paise, body.member_count)}


class SplitRow(BaseModel):
    payer_id: str
    user_id: str
    share_paise: int
    status: str


class SettleUpIn(BaseModel):
    splits: list[SplitRow]


@app.post("/splits/settle-up")
def settle_up(body: SettleUpIn) -> dict:
    return {"balances": logic.settle_up_balances([s.model_dump() for s in body.splits])}


class RecurringIn(BaseModel):
    from_date: date
    frequency: str = Field(pattern="^(WEEKLY|MONTHLY|YEARLY)$")


@app.post("/recurring/next-run")
def next_run(body: RecurringIn) -> dict:
    return {"next_run_on": logic.next_run_date(body.from_date, body.frequency).isoformat()}


class FareIn(BaseModel):
    distance_meters: int
    claimed_paise: int
    has_evidence: bool = False
    journey_missing: bool = False


@app.post("/verification/check")
def verification_check(body: FareIn) -> dict:
    estimate = logic.estimate_fare_paise(body.distance_meters) if body.distance_meters else None
    return {
        "estimated_fare_paise": estimate,
        "flags": logic.verification_flags(
            claimed=body.claimed_paise, estimated_fare=estimate,
            has_evidence=body.has_evidence, journey_missing=body.journey_missing),
    }


class JournalLine(BaseModel):
    debit_paise: int = 0
    credit_paise: int = 0


class JournalIn(BaseModel):
    lines: list[JournalLine]


@app.post("/accounting/journal-balanced")
def journal_balanced(body: JournalIn) -> dict:
    return {"balanced": logic.journal_balanced([line.model_dump() for line in body.lines])}


class EventExpense(BaseModel):
    status: str
    claimed_amount_paise: int
    approved_amount_paise: int | None = None


class SponsorshipRow(BaseModel):
    promised_paise: int
    received_paise: int


class EventSummaryIn(BaseModel):
    budget_paise: int
    expenses: list[EventExpense]
    sponsorships: list[SponsorshipRow]


@app.post("/college/event-summary")
def event_summary(body: EventSummaryIn) -> dict:
    return logic.event_summary(
        body.budget_paise,
        [e.model_dump() for e in body.expenses],
        [s.model_dump() for s in body.sponsorships],
    )


class DueRow(BaseModel):
    amount_paise: int
    paid_paise: int
    status: str


class DuesSummaryIn(BaseModel):
    dues: list[DueRow]


@app.post("/college/dues-summary")
def dues_summary(body: DuesSummaryIn) -> dict:
    return logic.dues_summary([d.model_dump() for d in body.dues])


class SponsorshipStatusIn(BaseModel):
    promised_paise: int
    received_paise: int


@app.post("/college/sponsorship-status")
def sponsorship_status(body: SponsorshipStatusIn) -> dict:
    return {"status": logic.sponsorship_status(body.promised_paise, body.received_paise)}


class DueStatusIn(BaseModel):
    amount_paise: int
    paid_paise: int
    waived: bool = False


@app.post("/college/due-status")
def due_status(body: DueStatusIn) -> dict:
    return {"status": logic.due_status(body.amount_paise, body.paid_paise, body.waived)}


# --- Database writes (Python owns these) ------------------------------------
import os as _os

from fastapi import Header, HTTPException

from . import db as _db


def _check_token(token: str | None) -> None:
    expected = _os.environ.get("PYTHON_API_TOKEN")
    if expected and token != expected:
        raise HTTPException(status_code=401, detail="Invalid internal token")


def _write(fn, *args):
    try:
        result = fn(*args)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _db.jsonable(result) if isinstance(result, dict) else result


class SponsorshipReceiptIn(BaseModel):
    user_id: str
    workspace_id: str
    sponsorship_id: str
    amount_paise: int


@app.post("/db/sponsorship-receipt")
def db_sponsorship_receipt(body: SponsorshipReceiptIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write(_db.record_sponsorship_receipt, body.user_id, body.workspace_id,
                  body.sponsorship_id, body.amount_paise)


class DuePaymentIn(BaseModel):
    user_id: str
    workspace_id: str
    due_id: str
    amount_paise: int


@app.post("/db/due-payment")
def db_due_payment(body: DuePaymentIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write(_db.record_due_payment, body.user_id, body.workspace_id,
                  body.due_id, body.amount_paise)


class SettleSplitIn(BaseModel):
    user_id: str
    workspace_id: str
    split_id: str


@app.post("/db/settle-split")
def db_settle_split(body: SettleSplitIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write(_db.settle_split, body.user_id, body.workspace_id, body.split_id)


class CreateEventIn(BaseModel):
    user_id: str
    workspace_id: str
    name: str
    description: str | None = None
    venue: str | None = None
    starts_on: str
    ends_on: str | None = None
    budget_paise: int = 0


@app.post("/db/create-event")
def db_create_event(body: CreateEventIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write(_db.create_event, body.user_id, body.workspace_id, body.model_dump())


class CreateDuesIn(BaseModel):
    user_id: str
    workspace_id: str
    period_label: str
    amount_paise: int


@app.post("/db/create-dues")
def db_create_dues(body: CreateDuesIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write(_db.create_dues_for_all_members, body.user_id, body.workspace_id,
                  body.period_label, body.amount_paise)


# --- Core writes (expenses, approvals, payments, finance) -------------------
from . import core_db as _core


def _write_core(fn, *args):
    try:
        result = fn(*args)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if isinstance(result, dict) and "allocations" in result:
        return {"allocations": [
            {**_db.jsonable({k: v for k, v in a.items() if k != "payment"}),
             "payment": _db.jsonable(a["payment"])}
            for a in result["allocations"]]}
    return _db.jsonable(result)


class CreateExpenseIn(BaseModel):
    user_id: str
    workspace_id: str
    client_id: str
    merchant: str | None = None
    description: str
    category_id: str | None = None
    journey_from: str | None = None
    journey_to: str | None = None
    distance_meters: int | None = None
    expense_date: str
    currency: str = "INR"
    claimed_amount_paise: int
    receipt_ids: list[str] = []


@app.post("/db/create-expense")
def db_create_expense(body: CreateExpenseIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write_core(_core.create_expense, body.user_id, body.model_dump())


class DecideExpenseIn(BaseModel):
    user_id: str
    workspace_id: str
    expense_id: str
    approved_amount_paise: int
    expected_version: int
    note: str | None = None


@app.post("/db/decide-expense")
def db_decide_expense(body: DecideExpenseIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write_core(_core.decide_expense, body.user_id, body.workspace_id,
                       body.expense_id, body.approved_amount_paise,
                       body.expected_version, body.note)


class AllocationIn(BaseModel):
    source: str
    payer_user_id: str | None = None
    method: str
    amount_paise: int
    reference: str | None = None


class RecordPaymentsIn(BaseModel):
    user_id: str
    workspace_id: str
    expense_id: str
    allocations: list[AllocationIn]


@app.post("/db/record-payments")
def db_record_payments(body: RecordPaymentsIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write_core(_core.record_payments, body.user_id, body.workspace_id,
                       body.expense_id, [a.model_dump() for a in body.allocations])


class PayReimbursementIn(BaseModel):
    user_id: str
    workspace_id: str
    reimbursement_id: str
    amount_paise: int
    method: str
    reference: str | None = None


@app.post("/db/pay-reimbursement")
def db_pay_reimbursement(body: PayReimbursementIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write_core(_core.pay_reimbursement, body.user_id, body.workspace_id,
                       body.reimbursement_id, body.amount_paise, body.method, body.reference)


class CreateAdvanceIn(BaseModel):
    user_id: str
    workspace_id: str
    received_by_id: str
    amount_paise: int
    purpose: str


@app.post("/db/create-cash-advance")
def db_create_advance(body: CreateAdvanceIn, x_internal_token: str | None = Header(default=None)) -> dict:
    _check_token(x_internal_token)
    return _write_core(_core.create_cash_advance, body.user_id, body.workspace_id,
                       body.received_by_id, body.amount_paise, body.purpose)


class UpiLinkRequest(BaseModel):
    upi_id: str
    name: str
    amount_paise: int
    note: str

@app.post("/upi/pay-link")
def upi_link(req: UpiLinkRequest):
    return {"link": logic.upi_pay_link(req.upi_id, req.name, req.amount_paise, req.note)}

class GstRequest(BaseModel):
    expenses: list[dict]

@app.post("/reports/gst-input-credit")
def gst_credit(req: GstRequest):
    return logic.gst_input_credit(req.expenses)

@app.post("/reports/duplicate-suspects")
def duplicates(req: GstRequest):
    return {"pairs": logic.duplicate_suspects(req.expenses)}

class ReminderRequest(BaseModel):
    expenses: list[dict]
    now_ts: int
    stale_days: int = 3

@app.post("/reports/approval-reminders")
def reminders(req: ReminderRequest):
    return {"reminders": logic.approval_reminders(req.expenses, req.now_ts, req.stale_days)}
