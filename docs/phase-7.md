# Phase 7 — Cash verification and fraud detection

## Honest starting point

Software cannot guarantee the exact cash amount paid. A photo or AI cannot
prove it either. The goal is to **reduce misuse**: make inflating a claim
harder, riskier and more visible, and give approvers clear signals.
A flag is a prompt to review — never an accusation or auto-rejection.

## Layers built

1. **Journey details** — from, to, distance (km) on travel expenses, with a
   configurable fare estimate (workspace settings: base fare + per-km rate).
   Claim ₹200 vs estimate ₹150 → `OVER_FARE_ESTIMATE` flag for the approver,
   who can approve ₹150 (claimed vs approved, Phase 3).
2. **Driver/vendor confirmation** — one-time link/QR (48h, hashed token).
   The vendor enters the amount *they* received, no login needed. Mismatch
   with the claim → high-severity `VENDOR_AMOUNT_MISMATCH` flag.
3. **Witness confirmation** — a teammate confirms/declines; submitter cannot
   witness their own expense.
4. **Evidence policy** — cash claims above the workspace threshold with no
   receipt → `NO_EVIDENCE` flag.
5. **Pattern detection** — frequent cash claims, repeated round amounts
   (₹200, ₹200, ₹200…), possible duplicates (same amount, same day).
6. **Random checks** — configurable % of cash expenses flagged for review
   (deterministic per expense, so re-running checks is stable).
7. **Audit trail** — every decision/confirmation is recorded; approvers see
   flags, witnesses and vendor confirmations on the expense page.

## Test

```bash
npm test   # fare estimate, flag rules, vendor mismatch, random check
npm run db:migrate -- --name phase7_cash_verification
```

Manual: submit a Travel expense, journey 8 km, claim ₹200 → record cash
payment → Run verification checks → see the over-estimate flag. Generate a
vendor link, open it, enter ₹150 → mismatch flag appears. Request a witness
and confirm as that user.

## Limits & next

Vendor collusion is still possible; fare estimates need local rates (settings)
or a maps API later; OTP-to-vendor-phone is an alternative to links where
phone numbers are available; ML anomaly scoring only after real data exists.
