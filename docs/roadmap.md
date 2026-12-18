# Roadmap

Build in phases. Each phase ends with tests and a short demo before moving on.

1. **Setup, auth, workspaces, roles** — Auth.js, workspace CRUD, invitations,
   server-side permission checks, tenant-scoped queries.
2. **Expenses, receipts, AI extraction** — private uploads, signed URLs,
   OpenAI Vision extraction with manual correction and graceful failure.
3. **Approvals & payment allocations** — approval history, claimed vs approved,
   mixed payments, optimistic locking.
4. **Reimbursements & cash advances** — partial reimbursements, advance
   lifecycle, confirmed cash returns, settlement history.
5. **Financial accounts & double-entry accounting** — accounts, transfers,
   balanced immutable journals, reversals.
6. **Offline submission & sync** — IndexedDB, photo queue, idempotent sync,
   clear local-vs-confirmed states.
7. **Cash verification & fraud detection** — journey details, vendor QR/OTP,
   witnesses, fare estimates, random checks, pattern detection, cash policies.
8. **Budgets, bank import & reconciliation.**
9. **Reports, dashboards, testing (Vitest + Playwright), Vercel deployment.**

## Cash misuse, honestly

Example: a member pays an auto driver ₹150 in cash but claims ₹200. No software
can guarantee the exact cash amount in every case. SmartSpend reduces misuse by
combining journey details, fare estimates where reliable, evidence, witness or
vendor confirmation, configurable policies, claimed-vs-approved amounts, random
verification, pattern detection and full audit logs.
