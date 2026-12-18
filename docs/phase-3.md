# Phase 3 — Approvals and payment allocations

## Concepts (kept separate on purpose)

- **Expense** — what was bought, claimed amount.
- **Approval** — accepted? For how much? (`approvedAmountPaise` ≤ claimed)
- **Payment** — a real money movement: one method (cash/UPI/bank/card), one
  source (personal or workspace funds), one payer.
- **Payment allocation** — which payment covers which portion of an expense.
  Mixed payments = several allocations, total ≤ claimed amount.
- **Reimbursement** — money owed back to a member. Calculated from approved
  amount + personal payments; actually paying it is Phase 4.

## What was built

- Approve / partially approve / reject with a note; append-only
  `ExpenseApprovalHistory` + audit log.
- Submitters cannot approve their own expense (Owner exception for tiny teams).
- **Optimistic locking** (`Expense.version`): two approvers at once → first
  wins, second gets 409 "already decided".
- Record payments with splits: e.g. ₹600 cash personally by Meera +
  ₹400 UPI from workspace funds on a ₹1,000 expense. Over-allocation rejected.
- Expense detail page: claimed vs approved, allocations, reimbursement-due
  preview, approval history, comments.

## Real-world example

Arjun claims ₹200 for an auto ride he paid in cash. Approver checks the fare
estimate and approves ₹150 with a note → `PARTIALLY_APPROVED`. Arjun recorded
a ₹200 personal cash payment, but reimbursement due is ₹150 — approval caps it.

## Test

```bash
npm test   # approval status, allocation limits, personal-payment sums
npm run db:migrate -- --name phase3_approvals_payments
```

Manual: submit an expense as Member → sign in as Approver/Admin → open it →
approve a smaller amount → record a split payment → check the due amount.

## Not yet

Reimbursement payments + cash advances (Phase 4), refunds/adjustments,
multi-level approval chains.
