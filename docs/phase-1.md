# Phase 1 — Auth, workspaces and roles

## What was built

- **Auth.js (NextAuth v5)** with email + password (bcrypt-hashed, cost 12),
  JWT sessions, `/login` and `/register` pages (React Hook Form + Zod).
- **Workspaces:** create (creator becomes Owner), list mine, view members.
  Creation is one transaction: workspace + owner membership + settings + audit log.
- **Invitations:** Owner/Admin invites by email with a role; the raw token is
  shown once as a link, only its SHA-256 hash is stored, it expires in 7 days,
  and the accepting account's email must match the invited email.
- **Roles:** Owner, Admin, Finance Manager, Approver, Member, Viewer.
  Permission map in `src/lib/permissions.ts`; role changes protect the last
  owner and only owners can grant Owner.
- **Tenant isolation:** `requireWorkspaceMember()` loads membership from the DB
  on every workspace-scoped request. Non-members get 404 (existence is not
  leaked); members without permission get 403. Middleware only protects pages —
  API routes check auth + membership themselves.

## Real-world example

Priya creates "Robotics Club" and is Owner. She invites Arjun as Approver and
Meera as Member. Meera can submit expenses (Phase 2) but cannot approve her own
or pay reimbursements — the server rejects it even if she calls the API directly.
Someone in a different workspace cannot see Robotics Club at all.

## Run it locally

You need PostgreSQL (e.g. Neon/Supabase free tier, or local Docker).

```bash
cp .env.example .env
# set DATABASE_URL and AUTH_SECRET (generate: npx auth secret)
npm install
npm run db:migrate -- --name phase1_auth_workspaces
npm run dev
```

Then: register → create a workspace → invite a second email → register that
account → open the invite link → accept.

## Test

```bash
npm test          # money, slug, tokens, permissions
npm run typecheck
npm run build
```

## Known limitations (deliberate, for later phases)

- Invite links are returned to the inviter to share; email sending comes with
  the notifications phase.
- No password reset / email verification yet.
- Google/GitHub OAuth can be added as extra Auth.js providers later; workspace
  logic only depends on `session.user.id`, so nothing else changes.
