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
