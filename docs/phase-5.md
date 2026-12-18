# Phase 5 — Financial accounts and double-entry accounting

## The idea in simple words

Every money event is recorded twice: where it came from (credit) and where it
went (debit). Debits must equal credits — always. That is why the books can be
trusted: money cannot appear or disappear silently.

- Income ₹5,000 into bank: **Dr Bank ₹5,000 / Cr Income ₹5,000**
- Expense ₹1,050 from bank: **Dr Operating Expenses / Cr Bank**
- Transfer cash → bank: **Dr Bank / Cr Cash**
- Approved expense ₹150 paid personally: **Dr Operating Expenses ₹150 /
  Cr Reimbursements Payable ₹150** (we owe the member)

## What was built

- **Chart of accounts** seeded per workspace (Cash, Bank, Wallet, Advances
  Receivable, Reimbursements Payable, Accounts Payable, Card Payable, Owner
  Equity, Income, Operating Expenses).
- **Financial accounts** (cash/bank/wallet/card), each backed by its own
  ledger account. Opening balances post a journal against Owner Equity.
- **Journal entries:** balanced-only validation, posted = immutable (no
  edit/delete API), corrections via **reversal entries**.
- **Balances derived** from journal lines with normal-balance signs — never a
  stored number that can drift.
- **Trial balance** page proving total debits = total credits.
- `postApprovedExpense()` posts an approved expense to the ledger
  (idempotent per expense), splitting Reimbursements Payable vs Accounts Payable.

## Test

```bash
npm test   # journal balancing + balance signs
npm run db:migrate -- --name phase5_accounting
```

Manual: Accounts page → add "HDFC Current" (bank, opening ₹10,000) → record
income ₹5,000 → transfer ₹2,000 to a cash account → check balances and the
trial balance → reverse an entry and watch balances restore.

## Not yet

Auto-posting on approval/reimbursement/advance events (service exists for
expenses; wiring triggers comes with reports), bank import/reconciliation
(Phase 8), period closing.
