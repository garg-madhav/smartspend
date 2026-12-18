# Phase 9 — Reports, dashboards, testing, deployment

## Reports & dashboard

Per workspace (`/dashboard/[workspaceId]/reports`):

- Claimed vs approved (with approval rate), pending approvals
- Reimbursements outstanding, cash advances outstanding
- Ledger income, open verification flags, unmatched bank rows
- Recharts: approved spend last 6 months (bar), by category (pie)
- Category breakdown + top submitters
- **CSV export** of all expenses (claimed vs approved, journey details)

## Testing

```bash
npm test            # Vitest unit tests (money, approvals, ledger, offline,
                    # verification, bank CSV, budgets, reports…)
npm run test:e2e    # Playwright smoke tests (needs: npx playwright install)
```

GitHub Actions CI template is in `docs/ci-workflow.yml` — copy it to
`.github/workflows/ci.yml` in the GitHub web UI (the Muse GitHub App
lacks workflow-file permission, so it could not push that path). It runs:
install → prisma generate + validate → typecheck → unit tests → build.

## Deployment (Vercel + Neon/Supabase + R2)

1. **Database:** create a free PostgreSQL on Neon or Supabase; copy the
   connection string.
2. **Storage:** create a private Cloudflare R2 (or S3) bucket + API keys.
3. **Vercel:** import `garg-madhav/smartspend`, set environment variables:
   `DATABASE_URL`, `AUTH_SECRET` (long random), `S3_BUCKET`,
   `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_ENDPOINT`, `S3_REGION`,
   optional `OPENAI_API_KEY`.
4. **Migrations:** run once against production:
   `DATABASE_URL=... npm run db:deploy`
   (creates all tables from `prisma/migrations` — generate the first
   migration locally with `npm run db:migrate` if none exists yet).
5. **Verify:** open the deployed URL, check `/api/health` returns
   `{"ok":true}`, register, create a workspace, run the full flow:
   expense → approve → payment → reimbursement → advance → budget →
   bank import → reports.

## Honest status

All 9 phases are implemented and were integration-tested on 2026-12-18
against a real PostgreSQL + production build: register/login, workspace,
invite, expense (₹200 claim, ₹150 fare estimate), idempotent retry, cash
payment, verification flag, vendor confirmation, partial approval ₹150,
reimbursement ₹150 paid in parts, cash advance + confirmed return, bank
account/income journal, trial balance, budget spent, bank CSV import +
dedupe + auto-match, CSV export, tenant isolation. Bugs found and fixed
in that run: Prisma relation fields on wrong models, missing
`finance:manage` permission, Auth.js `trustHost`, report ledger relation
name, JSON null handling. Still unverified: live S3/R2 uploads, OpenAI
extraction, Playwright e2e, and the Vercel deploy itself.
