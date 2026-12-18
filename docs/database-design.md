# Database design

PostgreSQL + Prisma. All tenant-owned tables carry `workspaceId` and every query
filters by it. Money columns are `Int` paise (use `BigInt` only if amounts may
exceed ~₹2.1 crore per value). Timestamps in UTC.

## Implemented in schema (Phase 1)

`User`, `Workspace`, `WorkspaceMember` (unique workspace+user, role enum),
`WorkspaceInvitation` (hashed token, expiry), `WorkspaceSettings` (cash policy),
`Expense` (claimed vs approved paise, status, `clientId` unique per workspace,
`version` for optimistic locking), `AuditLog`.

## Planned models by phase

- **Phase 2:** `Category`, `ExpenseLineItem`, `Receipt`, `ExpenseEvidence`
  (private storage key, extraction JSON + status; extraction ≠ approval).
- **Phase 3:** `ExpenseApprovalHistory`, `ExpenseComment`, `ExpenseAdjustment`,
  `Payment`, `PaymentAllocation` (allocation sum must equal payment amount;
  supports mixed/multiple payers).
- **Phase 4:** `Reimbursement`, `ReimbursementPayment` (partial payments),
  `CashAdvance`, `CashAdvanceSettlement`, `CashHandover`
  (remaining = advance − spent − returned; return confirmed by receiver).
- **Phase 5:** `FinancialAccount`, `LedgerAccount`, `JournalEntry`,
  `JournalLine` (balanced, immutable once posted).
- **Phase 7:** `ExpenseWitness`, vendor confirmation (QR/OTP) records,
  journey details on travel expenses, verification flags.
- **Phase 8:** `Department`, `Budget`, `BankStatementImport`,
  `BankTransaction`, `Reconciliation`, `ReconciliationMatch`.
- **Cross-cutting:** `Notification`, `AuditLog` (already present).

## Key constraints & indexes

- Unique: `(workspaceId, userId)` membership; `(workspaceId, clientId)` expense
  idempotency; invitation token hash; workspace slug.
- Indexes start with `workspaceId` (tenant scoping), then status/date/actor.
- Foreign keys cascade from workspace to tenant data; audit logs use `SetNull`
  so history survives deletions.
- Business rules enforced in transactions: allocation totals, reimbursement
  not exceeding approved personally-paid amount, balanced journals, advance
  settlement not going negative without an explicit adjustment.
