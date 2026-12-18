"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupeesToPaise } from "@/lib/money";

const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";
const label = "block text-sm font-medium text-slate-700";

function parse(raw: string): number | null {
  try { const v = rupeesToPaise(raw); return v >= 0 ? v : null; } catch { return null; }
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json()).error ?? "Something went wrong");
  return res.json();
}

export function EventForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const budgetPaise = parse(String(f.get("budget") ?? "0"));
    if (budgetPaise == null) return setError("Enter a valid budget");
    setBusy(true); setError(null);
    try {
      await post(`/api/workspaces/${workspaceId}/events`, {
        name: String(f.get("name")), venue: String(f.get("venue") ?? "") || undefined,
        startsOn: String(f.get("startsOn")), endsOn: String(f.get("endsOn") ?? "") || undefined, budgetPaise,
      });
      (e.target as HTMLFormElement).reset(); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Event name<input name="name" required placeholder="Annual Fest 2026" className={field} /></label>
      <label className={label}>Venue<input name="venue" placeholder="Main auditorium" className={field} /></label>
      <label className={label}>Starts<input name="startsOn" type="date" required className={field} /></label>
      <label className={label}>Ends<input name="endsOn" type="date" className={field} /></label>
      <label className={label}>Budget (₹)<input name="budget" inputMode="decimal" placeholder="100000" className={field} /></label>
      <div className="flex items-end">
        <button disabled={busy} className="w-full rounded-lg bg-gradient-to-r from-rose-500 to-orange-500 px-4 py-2 font-semibold text-white shadow-md shadow-rose-500/25 disabled:opacity-50">Create event</button>
      </div>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
    </form>
  );
}

export function SponsorshipForm({ workspaceId, events }: { workspaceId: string; events: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const promisedPaise = parse(String(f.get("promised") ?? ""));
    if (!promisedPaise) return setError("Enter the promised amount");
    setBusy(true); setError(null);
    try {
      await post(`/api/workspaces/${workspaceId}/sponsorships`, {
        sponsorName: String(f.get("sponsorName")), contactName: String(f.get("contactName") ?? "") || undefined,
        promisedPaise, eventId: String(f.get("eventId") ?? "") || undefined,
      });
      (e.target as HTMLFormElement).reset(); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Sponsor<input name="sponsorName" required placeholder="TechCorp" className={field} /></label>
      <label className={label}>Contact person<input name="contactName" placeholder="Priya (marketing)" className={field} /></label>
      <label className={label}>Promised (₹)<input name="promised" required inputMode="decimal" placeholder="50000" className={field} /></label>
      <label className={label}>For event
        <select name="eventId" className={field}>
          <option value="">General club fund</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </label>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 px-4 py-2 font-semibold text-white shadow-md shadow-amber-500/25 disabled:opacity-50 sm:col-span-2">Add sponsorship</button>
    </form>
  );
}

export function AmountButton({ url, buttonLabel, placeholder }: { url: string; buttonLabel: string; placeholder: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <span className="flex items-center gap-2">
      <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder={placeholder} className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
      <button
        disabled={busy || !parse(amount)}
        onClick={async () => { setBusy(true); try { await post(url, { amountPaise: parse(amount) }); setAmount(""); router.refresh(); } finally { setBusy(false); } }}
        className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 disabled:opacity-50"
      >
        {buttonLabel}
      </button>
    </span>
  );
}

export function DuesForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const amountPaise = parse(String(f.get("amount") ?? ""));
    if (!amountPaise) return setError("Enter the dues amount");
    setBusy(true); setError(null);
    try {
      await post(`/api/workspaces/${workspaceId}/dues`, { periodLabel: String(f.get("periodLabel")), amountPaise });
      (e.target as HTMLFormElement).reset(); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
      <label className={label}>Period<input name="periodLabel" required placeholder="Odd semester 2026" className={field} /></label>
      <label className={label}>Dues per member (₹)<input name="amount" required inputMode="decimal" placeholder="500" className={field} /></label>
      <div className="flex items-end">
        <button disabled={busy} className="w-full rounded-lg bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-2 font-semibold text-white shadow-md shadow-teal-500/25 disabled:opacity-50">Create dues for all members</button>
      </div>
      {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
    </form>
  );
}

export function TagEventSelect({ workspaceId, expenseId, events, currentEventId }: {
  workspaceId: string; expenseId: string; events: { id: string; name: string }[]; currentEventId: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <select
      value={currentEventId ?? ""}
      disabled={busy}
      onChange={async (e) => {
        setBusy(true);
        await post(`/api/workspaces/${workspaceId}/expenses/${expenseId}/event`, { eventId: e.target.value || null });
        setBusy(false); router.refresh();
      }}
      className={field}
    >
      <option value="">No event</option>
      {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
    </select>
  );
}
