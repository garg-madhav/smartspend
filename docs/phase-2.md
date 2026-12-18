# Phase 2 — Expenses, receipts and AI extraction

## What was built

- **Categories** per workspace (defaults seeded at workspace creation:
  Travel, Food, Equipment, Software, Venue, Printing, Other).
- **Expenses:** create + list, scoped to the workspace, claimed amount in
  integer paise, status starts `PENDING`. Creation is idempotent on
  `(workspaceId, clientId)` — retries/offline sync cannot duplicate.
- **Receipts:** private S3-compatible storage. Flow:
  1. Browser asks the server for a signed upload URL (type/size validated:
     JPEG/PNG/WebP/PDF, max 10 MB).
  2. Browser uploads directly to storage (file never passes through our server).
  3. Browser confirms; server marks the receipt `UPLOADED` and tries extraction.
  4. Downloads use short-lived (5 min) signed URLs after a membership check.
- **AI extraction (OpenAI Vision):** merchant, date, subtotal, tax, total,
  currency, suggested category. Amounts are requested as decimal strings and
  converted to paise exactly. The form is pre-filled and the user corrects it.
  - No `OPENAI_API_KEY` → extraction `SKIPPED`, manual entry.
  - AI failure → extraction `FAILED`, receipt kept, manual entry.
  - Extraction is **never** an approval and cannot prove cash actually paid.

## Real-world example

Meera photographs a café bill. AI fills merchant "Cafe Aroma", total ₹1,050,
category Food. She fixes the date, adds "Team lunch after hackathon", submits.
The expense is `PENDING` with claimed ₹1,050 — approval (Phase 3) is separate.

## Setup

Add to `.env` (see `.env.example`): `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, optionally `S3_ENDPOINT`/`S3_REGION` (R2/MinIO),
and optionally `OPENAI_API_KEY`.

```bash
npm install
npm run db:migrate -- --name phase2_expenses_receipts
npm run dev
```

## Test

```bash
npm test   # includes extraction parsing -> paise
```

Manual: open a workspace → View expenses → New expense → upload a receipt
photo (with storage + OpenAI configured) and check pre-fill; submit without a
receipt too (cash expenses may have none).

## Not yet

Approvals/payment allocations (Phase 3), editing expenses, multiple-receipt UI
(API supports up to 10), OCR for PDFs (images only for now).
