# Architecture

Modular monolith: one Next.js app, clear internal modules. Microservices would
add deployment and consistency pain with no benefit at this scale.

## Modules (planned boundaries)

- `identity` — auth, users, sessions (Auth.js)
- `workspaces` — workspaces, members, invitations, roles, settings
- `expenses` — expenses, line items, receipts, evidence, comments, approvals
- `payments` — payments, allocations, reimbursements, cash advances/handovers
- `accounting` — financial accounts, ledger accounts, journal entries/lines
- `banking` — statement imports, bank transactions, reconciliation
- `budgets` — departments, budgets
- `verification` — cash verification, witnesses, fraud signals
- `offline` — IndexedDB queue + sync API (idempotency keys)
- `notifications`, `audit`

## Request flow for a protected action

1. Authenticate the user (session).
2. Load `WorkspaceMember` for `(userId, workspaceId)` — if absent, 404/403.
3. Check the member's role against the required permission (`src/lib/permissions.ts`).
4. Validate input with Zod.
5. Run financial changes inside a database transaction.
6. Write an `AuditLog` entry in the same transaction.
7. Return a response that contains only that workspace's data.

## Folder structure

```text
src/
  app/            # routes (App Router)
  components/     # UI components
  lib/            # money, permissions, validation, db client (Phase 1)
  server/         # server-only services per module (Phase 1+)
prisma/           # schema + migrations
docs/             # design docs
```

## Concurrency & idempotency

- Offline/retried submissions carry a client-generated UUID (`clientId`);
  `@@unique([workspaceId, clientId])` makes duplicates impossible.
- Approvals use optimistic locking (`Expense.version`): two approvers acting at
  once — only the first update with the expected version succeeds.
- Journal entries: sum(debits) must equal sum(credits), enforced in the service
  layer inside a transaction; posted entries are immutable, corrections are
  reversals/adjustments.
