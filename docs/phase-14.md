# Phase 14 — Forgot password

Users who forget their password can reset it with an email code.
No database change was needed: the `EmailOtp` table from Phase 13 already
has a `purpose` column, so reset codes use `purpose = "reset"` and stay
completely separate from account-verification codes (`purpose = "verify"`).

## How it works (user view)

1. On the Sign in page, tap **Forgot password?**
2. Enter the account email → **Send reset code**.
3. Brevo emails a 6-digit code ("Reset your SmartSpend password").
4. Type the code + a new password (twice) → password changes and the
   user is signed in straight away.

## Rules (same as verification OTP)

- 6-digit code, stored only as a SHA-256 hash, 10-minute life.
- Max 5 wrong tries, single use, 1 code per email per minute.
- After a successful reset, every other unused reset code for that
  email is invalidated.
- Receiving the code also marks the email verified.
- The "send code" answer is identical whether or not the email has an
  account, so nobody can probe which emails are registered.
- New password: 8–128 characters (same rule as registration; mirrored
  in Python as `new_password_ok` in `backend/app/logic.py`).

## Code

- `src/server/password-reset.ts` — request + reset logic.
- `src/app/api/auth/password/forgot/route.ts` — POST { email }.
- `src/app/api/auth/password/reset/route.ts` — POST { email, code, newPassword }.
- `src/app/forgot-password/page.tsx` + `src/components/forgot-password-form.tsx`.
- `src/server/email.ts` — `resetEmailHtml`; `src/server/otp.ts` picks
  subject/body by purpose.
- Login form links to `/forgot-password`.

## Tested

- Unit: reset validation schemas (TS), password rule (Python).
- Live local: request code, wrong code rejected, correct code resets,
  old password stops working, new password signs in, code reuse rejected.
