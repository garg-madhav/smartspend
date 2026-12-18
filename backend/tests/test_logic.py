import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import logic


def test_money_is_integer_paise():
    assert logic.rupees_to_paise("250.50") == 25050
    assert logic.rupees_to_paise("₹1,250") == 125000
    assert logic.format_inr(125050) == "₹1,250.50"


def test_reimbursement_capped_by_approval():
    # Claim ₹200, paid ₹200, approved ₹150 -> owed ₹150, never ₹200.
    assert logic.reimbursement_due_paise(15000, 20000) == 15000
    assert logic.reimbursement_due_paise(15000, 20000, 10000) == 5000


def test_approval_status_and_allocations():
    assert logic.approval_status(20000, 15000) == "PARTIALLY_APPROVED"
    assert logic.approval_status(20000, 20000) == "APPROVED"
    assert logic.allocations_valid(20000, [12000, 8000])
    assert not logic.allocations_valid(20000, [12000, 9000])


def test_cash_verification():
    assert logic.estimate_fare_paise(8000) == 15000
    flags = logic.verification_flags(claimed=20000, estimated_fare=15000,
                                     has_evidence=False, journey_missing=False)
    assert "OVER_FARE_ESTIMATE" in flags


def test_journal_must_balance():
    assert logic.journal_balanced([{"debit_paise": 10000}, {"credit_paise": 10000}])
    assert not logic.journal_balanced([{"debit_paise": 10000}, {"credit_paise": 9000}])


def test_splits_and_settle_up():
    assert logic.equal_shares(100000, 3) == [33334, 33333, 33333]
    balances = logic.settle_up_balances([
        {"payer_id": "arjun", "user_id": "madhav", "share_paise": 62500, "status": "OPEN"},
        {"payer_id": "arjun", "user_id": "arjun", "share_paise": 62500, "status": "SETTLED"},
    ])
    assert balances[0] == {"user_id": "arjun", "owed_to_them_paise": 62500,
                           "they_owe_paise": 0, "net_paise": 62500}
    assert balances[1]["net_paise"] == -62500


def test_recurring_next_run():
    assert logic.next_run_date(date(2026, 12, 18), "MONTHLY") == date(2027, 1, 18)
    assert logic.next_run_date(date(2026, 1, 31), "MONTHLY") == date(2026, 2, 28)


def test_college_summaries():
    summary = logic.event_summary(
        10000000,
        [{"status": "APPROVED", "claimed_amount_paise": 3000000, "approved_amount_paise": 2800000}],
        [{"promised_paise": 5000000, "received_paise": 3000000}],
    )
    assert summary["net_paise"] == 200000
    assert logic.sponsorship_status(5000000, 3000000) == "PARTIALLY_RECEIVED"
    dues = logic.dues_summary([
        {"amount_paise": 50000, "paid_paise": 50000, "status": "PAID"},
        {"amount_paise": 50000, "paid_paise": 0, "status": "PENDING"},
    ])
    assert dues == {"total_due_paise": 100000, "collected_paise": 50000,
                    "pending_members": 1, "paid_members": 1}


def test_upi_pay_link():
    link = logic.upi_pay_link("arjun@okhdfc", "Arjun", 15000, "Auto fare")
    assert link.startswith("upi://pay?pa=arjun%40okhdfc")
    assert "am=150.00" in link and "cu=INR" in link

def test_gst_input_credit_only_approved():
    rows = [
        {"status": "APPROVED", "gst_paise": 18000},
        {"status": "PENDING", "gst_paise": 9000},
        {"status": "REJECTED", "gst_paise": 5000},
        {"status": "PARTIALLY_APPROVED", "gst_paise": 2000},
        {"status": "APPROVED", "gst_paise": None},
    ]
    assert logic.gst_input_credit(rows) == {"count": 2, "total_gst_paise": 20000}

def test_duplicate_suspects():
    base = {"submitted_by_id": "u1", "claimed_amount_paise": 125000, "merchant": "Canteen", "expense_date_ts": 1000000}
    rows = [dict(base, id="a"), dict(base, id="b", expense_date_ts=1000000 + 86400),
            dict(base, id="c", merchant="Other"), dict(base, id="d", expense_date_ts=1000000 + 30 * 86400)]
    pairs = logic.duplicate_suspects(rows)
    assert {"a": "a", "b": "b"} in pairs and len(pairs) == 1

def test_approval_reminders():
    now = 10 * 86400
    rows = [{"id": "old", "status": "PENDING", "created_at_ts": 0},
            {"id": "new", "status": "PENDING", "created_at_ts": now - 86400},
            {"id": "done", "status": "APPROVED", "created_at_ts": 0}]
    assert logic.approval_reminders(rows, now) == [{"id": "old", "days_waiting": 10}]

def test_otp_rules():
    assert logic.otp_valid("h", "h", 1000, 500, 0, False)[0] is True
    assert logic.otp_valid("x", "h", 1000, 500, 0, False)[0] is False
    assert logic.otp_valid("h", "h", 1000, 1500, 0, False)[0] is False  # expired
    assert logic.otp_valid("h", "h", 1000, 500, 5, False)[0] is False   # too many tries
    assert logic.otp_valid("h", "h", 1000, 500, 0, True)[0] is False    # already used


def test_new_password_rule():
    assert logic.new_password_ok("short") is False
    assert logic.new_password_ok("12345678") is True
    assert logic.new_password_ok("x" * 129) is False
