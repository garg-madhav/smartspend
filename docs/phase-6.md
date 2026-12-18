# Phase 6 — Offline expense submission and sync

## The problem

A member pays for an auto in a basement parking lot with no signal. The
expense (and receipt photo) must not be lost, and must not duplicate when
the network flaps during sync.

## How it works

1. **Save locally first.** Offline submissions go into an IndexedDB outbox
   (`smartspend-offline`) with a client-generated UUID (`clientId`) and the
   receipt photo Blob. The UI labels them **"Saved on this device — not
   submitted yet"**, clearly separate from server-confirmed expenses.
2. **Auto-sync on reconnect** (`online` event) or "Sync now": upload the
   receipt (presign → PUT → complete), then POST the expense.
3. **Idempotency:** every retry sends the same `clientId`; the server's
   `@@unique([workspaceId, clientId])` returns the existing expense instead
   of duplicating, even if the first response was lost.
4. **Retry policy:** network errors and 5xx/408/429 retry with exponential
   backoff (5s → 5min cap). 4xx validation/permission errors stop and stay
   visible as FAILED for the user to fix or discard.
5. **PWA shell:** manifest + service worker with an offline fallback page.
   Financial data is never cached by the service worker.

## Test

```bash
npm test   # backoff, retry policy, queue dedupe/FIFO
```

Manual: DevTools → Network → Offline → submit an expense with a photo →
see it in "Saved on this device" → go Online → it syncs and appears in the
server list exactly once. Toggle offline mid-sync and retry to check for
duplicates.

## Not yet

Background Sync API (sync runs when the app is open/reconnects), offline
editing of queued items, offline approvals/payments.
