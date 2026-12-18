# SmartSpend Python backend

The website's business logic lives here, in Python (FastAPI). Browsers
only run JavaScript, so the Next.js frontend stays TypeScript for the
screens; money, approvals, splits, verification, accounting and college
calculations are Python (`app/logic.py`) with API endpoints in
`app/main.py`.

## Run
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Then set `PYTHON_API_URL=http://localhost:8000` for the Next.js app.
Without it, the frontend falls back to its TypeScript port of the same
logic, so the site works either way.

## Test
```bash
python3 -m pytest tests -q   # or: python3 -m unittest discover tests
```
