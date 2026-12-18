# Phase 11 — College club features

Built for how college clubs actually run money.

## 1. Events & fests with budgets
**Problem:** Fest money mixes with club money; nobody knows if the fest
is over budget until it's over.
**Solution:** Create an event (Annual Fest, hackathon, workshop, trip)
with venue, dates and budget. Tag expenses to it from each expense page.
The event card shows budget used %, approved spend, pending claims,
sponsorship received vs promised, and net (received − spend).

## 2. Sponsorships — promised vs received
**Problem:** "TechCorp promised ₹50,000" but only ₹30,000 arrived, in parts.
**Solution:** Record the promise with sponsor + contact, link it to an
event, and record each receipt. Status moves PROMISED →
PARTIALLY_RECEIVED → RECEIVED automatically.

## 3. Membership dues
**Problem:** Semester club fees collected in cash/UPI, tracked in a notebook.
**Solution:** Create dues for all members for a period in one click
(idempotent — re-running never duplicates). Record full or partial
payments per member; waive with a required reason. Collection summary
shows collected vs total, paid vs pending members.

## Verified
- 46 unit tests (sponsorship/due status, event P&L, dues summary).
- Live API test: Annual Fest ₹1,00,000 budget, 4 expenses tagged,
  TechCorp ₹50,000 promised / ₹30,000 received (PARTIALLY_RECEIVED),
  net ₹27,800; dues ₹500 × 2 members, one paid, one pending.
- Migration `phase11_college_events_sponsors_dues` included.
