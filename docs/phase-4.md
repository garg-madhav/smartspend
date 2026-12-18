# Phase 4 — Reimbursements and cash advances

## Reimbursements

- Generated from an **approved** expense + its **personal** payment allocations.
- Share rule: approved amount split in proportion to funding.
  Claim ₹200 paid personally, approved ₹150 → owed ₹150.
  Claim ₹1,000 (₹600 personal + ₹400 workspace), approved ₹800 → owed ₹480.
- Multiple payers each get their own reimbursement record.
- **Partial payments** are first-class: pay ₹50 now, ₹100 later; status moves
  PENDING → PARTIALLY_PAID → PAID. Overpaying the remaining amount is rejected.
- Only Owner/Admin/Finance Manager can generate or pay reimbursements.

## Cash advances

Example: treasurer gives Meera ₹5,000 for an event.

- Advance records who gave, who received, amount, purpose.
- Settlements account for the cash:
  - `EXPENSE` — spent from the advance, linked to an expense (≤ its claimed amount).
  - `CASH_RETURN` — physical cash handed back. Starts
    `PENDING_CONFIRMATION`; finance/treasurer confirms the **actual** amount
    received. The person returning cash cannot confirm it themselves.
  - `ADJUSTMENT` — finance-only correction, note required.
- Remaining = advance − confirmed settlements. At ₹0 the advance auto-settles.
  ₹5,000 − ₹3,200 spent − ₹1,800 confirmed returned = settled.
- Full settlement history + audit logs are kept.

## Test

```bash
npm test   # shares, partial status, remaining-cash maths
npm run db:migrate -- --name phase4_reimbursements_advances
```

Manual: approve an expense → Generate reimbursement → Finance page → pay
partially → pay the rest. Then create a ₹5,000 advance → record a cash return
→ confirm it as a different finance user.

## Not yet

Linking advance spending in the UI (API supports `EXPENSE` settlements),
reimbursement via financial accounts/ledger (Phase 5), refunds.
