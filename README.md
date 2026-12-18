# SmartSpend

**AI-Powered Expense and Financial Management Platform** for college clubs, teams,
startups and small businesses.

SmartSpend combines team expense management (submit → receipt → AI extraction →
approval → reimbursement, plus cash advances) with business financial management
(accounts, income/expenses, budgets, bank import & reconciliation, double-entry
ledger, reports).

## Status

| Area | Status |
| --- | --- |
| Landing page + claimed/approved/reimbursed demo | ✅ Implemented |
| Money helpers (integer paise) + unit tests | ✅ Implemented & tested |
| Role/permission model, Zod validation schemas | ✅ Implemented (library level) |
| Prisma schema: users, workspaces, members, invitations, settings, expenses, audit log | ✅ Designed (Phase 1) |
| Auth (Auth.js email/password), workspaces, invitations, role checks | ✅ Implemented (needs PostgreSQL to run; see docs/phase-1.md) |
| Expenses, categories, receipt upload (private S3) + AI extraction | ✅ Implemented (needs PostgreSQL + S3 env; AI optional — see docs/phase-2.md) |
| Approvals (claimed vs approved), payment allocations, comments | ✅ Implemented (see docs/phase-3.md) |
| Reimbursements (partial payments), cash advances & settlement | ✅ Implemented (see docs/phase-4.md) |
| Financial accounts, double-entry ledger, trial balance | ✅ Implemented (see docs/phase-5.md) |
| Offline-first submission (IndexedDB outbox, idempotent sync) | ✅ Implemented (see docs/phase-6.md) |
| Cash verification: journey/fare estimate, vendor & witness confirmation, flags | ✅ Implemented (see docs/phase-7.md) |
| Budgets, bank CSV import (deduped), reconciliation | ✅ Implemented (see docs/phase-8.md) |
| Reports, dashboards, CSV export, CI, e2e smoke tests, deployment guide | ✅ Implemented (see docs/phase-9.md) |

Nothing above marked "planned" is implemented yet.

## Core rules

1. **Separate concepts:** Expense (what was bought) ≠ Payment (money moved) ≠
   Payment Allocation (which source paid) ≠ Reimbursement (owed to a member) ≠
   Approval (accepted?) ≠ Ledger Transaction (accounting impact).
2. **Money is integer paise.** ₹150.50 = `15050`. Never floating-point.
3. **Claimed ≠ approved.** Approvers may approve less than claimed (e.g. claim
   ₹200 for a ₹150 auto ride). Reimbursement is based on the approved amount.
4. **Tenant isolation:** every query is scoped to an authorised workspace;
   membership and role are checked on the server, never trusted from the client.
5. **Honest verification:** a photo or AI cannot prove the exact cash paid.
   Verification (vendor QR/OTP, journey details, witnesses, fare estimates,
   pattern detection) reduces misuse — it does not fake certainty.

## Tech stack

Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui (to be added) ·
PostgreSQL · Prisma · Auth.js · React Hook Form + Zod ·
OpenAI Vision (Phase 2) · S3-compatible storage · Recharts · Lucide ·
Vitest + Playwright · Vercel. Modular monolith, not microservices.

## Getting started

```bash
npm install
cp .env.example .env   # set DATABASE_URL etc.
npm run dev            # http://localhost:3000
npm test               # unit tests
npm run typecheck
npm run build
```

Database (once PostgreSQL is available):

```bash
npm run db:migrate
```

## Docs

- [Architecture](docs/architecture.md)
- [Database design](docs/database-design.md)
- [Roadmap](docs/roadmap.md)
