# Phase 10 — Real-world features: splits, recurring, policies

Three everyday problems, solved without breaking the core rules
(expense ≠ payment ≠ allocation ≠ reimbursement ≠ approval ≠ ledger).

## 1. Expense splits — "who owes whom"
**Problem:** Arjun pays ₹1,250 for team lunch. The club approves it, but
half was Madhav's share. Reimbursement alone can't express that.
**Solution:** Split any expense equally among chosen members from its
detail page. Shares use the approved amount once approved (else claimed),
remainder paise distributed exactly. The payer's own share auto-settles.
The **Splits & recurring** page shows settle-up balances across all open
splits: who gets money, who pays. Either side can mark a share settled.
Splits are a separate concept — they never change approval/reimbursement.

## 2. Recurring expenses
**Problem:** Rent, internet, subscriptions get forgotten or entered late.
**Solution:** Define weekly/monthly/yearly items. When due, SmartSpend
creates a normal **pending** expense (approval still applies) and advances
the next run date in the same transaction, so a period can never
double-create. Due items are processed when the workspace is opened;
a cron can call the same service in production.

## 3. Spending policies
**Problem:** A ₹5,000 "food" claim sails through because nobody set limits.
**Solution:** Finance sets a per-category limit per claim (e.g. Food ₹500).
Pending claims above the limit are listed for review on the Splits page.
Flagged, never auto-rejected — same philosophy as cash verification.

## Verified
- 42 unit tests (equal shares incl. remainder paise, settle-up balances,
  next-run dates, policy check).
- Live API test on PostgreSQL: ₹1,250 lunch split ₹625/₹625, settle-up
  Arjun gets ₹625 / Madhav pays ₹625; JioFiber ₹999 recurring created its
  due expense and advanced to next month; Food policy ₹500 saved.
- Migration `20261218082009_phase10_splits_recurring_policy` included.
