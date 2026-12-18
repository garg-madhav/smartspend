# Python-first architecture

Madhav's direction (2026-12-18): the website must mainly follow Python.

## Reality check, in simple words
A browser can only run JavaScript — no website's screens can be Python.
So the split is:
- **Python (main logic)** — `backend/` FastAPI service. Money, approvals,
  reimbursement rules, cash verification, journal balancing, splits,
  settle-up, recurring schedules, college event/dues summaries.
- **TypeScript (screens only)** — Next.js frontend. It calls the Python
  API when `PYTHON_API_URL` is set, with a TypeScript port of the same
  logic as fallback so the site never breaks.

## What is verified
- 8 Python tests pass (`backend/tests/test_logic.py`).
- Python API running live: `/health`, `/splits/settle-up`,
  `/reimbursement/due` return correct paise results.
- Website settle-up balances computed by the Python service end to end.

## Migration status
1. ✅ Calculations in Python: settle-up, equal shares, recurring dates,
   event/dues summaries, sponsorship/due status.
2. ✅ Database writes in Python (`backend/app/db.py`, psycopg against the
   same PostgreSQL): create event, sponsorship receipt, create dues,
   due payment, settle split. Python re-checks membership + finance role
   on every write; optional `PYTHON_API_TOKEN` internal header.
3. ✅ Core writes in Python (`backend/app/core_db.py`): create expense
   (idempotent), decide/approve with optimistic locking, record payment
   allocations, pay reimbursement, create cash advance.
4. Deploy Python on Render/Railway/Fly (Vercel is for the frontend);
   set `PYTHON_API_URL`, `PYTHON_API_TOKEN` and `DATABASE_URL`.

## Run locally
```bash
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
# in another terminal, from repo root:
PYTHON_API_URL=http://localhost:8000 npm run dev
```
