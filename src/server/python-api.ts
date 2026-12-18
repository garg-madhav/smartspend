/**
 * Client for the SmartSpend Python backend (backend/, FastAPI).
 * Business logic lives in Python; when PYTHON_API_URL is set the website
 * asks Python first and falls back to the TypeScript port on any failure,
 * so the site never breaks if the Python service is down.
 */
const BASE = process.env.PYTHON_API_URL;

export async function pythonPost<T>(path: string, body: unknown): Promise<T | null> {
  if (!BASE) return null;
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.PYTHON_API_TOKEN ? { "x-internal-token": process.env.PYTHON_API_TOKEN } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function pythonHealth(): Promise<boolean> {
  if (!BASE) return false;
  try {
    const res = await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}
