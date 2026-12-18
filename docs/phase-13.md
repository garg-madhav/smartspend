# Phase 13 — Email OTP verification + owner admin panel

## Email OTP
- Register -> 6-digit code emailed (Resend) -> verify screen -> signed in.
- Code stored only as SHA-256 hash (email + code), 10-minute expiry,
  max 5 attempts, single use, 60-second resend rate limit.
- Python rules in `backend/app/logic.py: otp_valid`; TypeScript mirror in `src/lib/otp.ts`.
- Set `RESEND_API_KEY` (+ optional `EMAIL_FROM`) in production. Once set,
  unverified accounts cannot sign in.
- Local testing without email: `ALLOW_DEV_OTP="true"` shows the code on screen.
  NEVER set this in production.

## Owner admin panel
- `/admin` — total/verified users, signups today/week, workspaces, expenses,
  total claimed/approved, latest signups and workspaces.
- Access: `ADMIN_EMAILS="you@example.com"` env, or `User.isPlatformAdmin`.
  Everyone else gets 404 (page does not reveal itself).
