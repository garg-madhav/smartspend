# Phase 8 — Budgets, bank imports, reconciliation

## Budgets

- Per workspace, optionally per category, monthly/quarterly/yearly/custom.
- **Spent = approved amounts** in the period (claims don't count until approved).
- Status: OK → WARNING at 80% → OVER above the limit, with a progress bar.

## Bank statement import

- CSV with flexible Indian-bank headers: Date, Narration/Description,
  Debit/Withdrawal, Credit/Deposit (or signed Amount), Balance, UTR/Reference.
- Amounts become signed integer paise (credit +, debit −).
- **Deduplication:** each row is hashed (date+amount+description+reference);
  re-importing the same or overlapping statement skips duplicates safely.
- Unreadable rows are counted and reported, never silently dropped.
- Import is audit-logged; finance permission required.

## Reconciliation

- **Auto-match:** unmatched bank rows match journal entries on the same
  account — exact amount, within 7 days, best score, each journal used once.
- **Manual match** to a journal entry or expense via API, or **Ignore**
  (bank charges you don't track, etc.).
- Unmatched rows stay visible — that's the point: they show money movements
  the books don't explain yet.

## Test

```bash
npm test   # CSV parsing, dedupe, match scoring, budget levels
npm run db:migrate -- --name phase8_budgets_bank
```

Sample CSV:

```csv
Date,Narration,Debit,Credit,Balance,UTR
01/12/2026,UPI payment auto fare,150.00,,4850.00,UTR123
02/12/2026,Sponsor payment,,10000.00,14850.00,UTR124
```

Import it twice: second time imports 0, duplicates 2. Record matching
income/expense journals, then Auto-match.

## Not yet

PDF/Excel statements, per-bank format profiles, split matches (one bank row
to many entries), budget alerts/notifications, approval blocking on
over-budget categories (policy decision per workspace).
