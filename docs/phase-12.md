# Phase 12 — UPI pay links, GST credit, duplicates, reminders

Real-world problems solved:
1. **UPI pay links** — save your UPI ID once (Finance page); anyone who owes you
   sees "Pay ₹X by UPI" and pays in one tap via a `upi://pay` deep link.
2. **GST input credit** — GST recorded on approved expenses is totalled on
   Reports as claimable input credit (Python computes).
3. **Duplicate detection** — same person, same amount, same shop within 7 days
   is flagged as a possible duplicate to check (never an accusation).
4. **Approval reminders** — pending claims waiting 3+ days are listed so
   approvers don't forget them.

Schema: `User.upiId`, `Expense.gstPaise` (migration phase12_upi_gst).
Python: `upi_pay_link`, `gst_input_credit`, `duplicate_suspects`,
`approval_reminders` in backend/app/logic.py with endpoints under /upi and /reports.
