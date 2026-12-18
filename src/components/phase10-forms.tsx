"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatINR, rupeesToPaise } from "@/lib/money";

function parseRupeesToPaise(raw: string): number | null {
  try { const v = rupeesToPaise(raw); return v > 0 ? v : null; } catch { return null; }
}

const field =
  "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";
const label = "block text-sm font-medium text-slate-200";

export function SplitForm({
  workspaceId,
  expenseId,
  members,
}: {
  workspaceId: string;
  expenseId: string;
  members: { userId: string; name: string }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(members.map((m) => m.userId));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true); setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/expenses/${expenseId}/splits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberUserIds: selected }),
    });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error ?? "Could not split");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {members.map((m) => {
          const on = selected.includes(m.userId);
          return (
            <button
              key={m.userId}
              type="button"
              onClick={() => setSelected(on ? selected.filter((id) => id !== m.userId) : [...selected, m.userId])}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${on ? "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/25" : "bg-white/[0.08] text-slate-300"}`}
            >
              {m.name}
            </button>
          );
        })}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={busy || selected.length === 0} onClick={submit} className="rounded-lg bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-500/25 disabled:opacity-50">
        Split equally among {selected.length}
      </button>
    </div>
  );
}

export function SettleButton({ workspaceId, splitId }: { workspaceId: string; splitId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch(`/api/workspaces/${workspaceId}/splits/${splitId}/settle`, { method: "POST" });
        router.refresh();
      }}
      className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 disabled:opacity-50"
    >
      Mark settled
    </button>
  );
}

export function RecurringForm({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amountPaise = parseRupeesToPaise(String(form.get("amount") ?? ""));
    if (!amountPaise) return setError("Enter a valid amount");
    setBusy(true); setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/recurring`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchant: String(form.get("merchant") ?? "") || undefined,
        description: String(form.get("description") ?? ""),
        categoryId: String(form.get("categoryId") ?? "") || undefined,
        amountPaise,
        frequency: String(form.get("frequency") ?? "MONTHLY"),
        nextRunOn: String(form.get("nextRunOn") ?? ""),
      }),
    });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error ?? "Could not create");
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className={label}>What is it?<input name="description" required placeholder="Office internet bill" className={field} /></label>
      <label className={label}>Merchant<input name="merchant" placeholder="JioFiber" className={field} /></label>
      <label className={label}>Amount (₹)<input name="amount" required inputMode="decimal" placeholder="999" className={field} /></label>
      <label className={label}>Category
        <select name="categoryId" className={field}>
          <option value="">No category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className={label}>Repeats
        <select name="frequency" className={field} defaultValue="MONTHLY">
          <option value="WEEKLY">Weekly</option>
          <option value="MONTHLY">Monthly</option>
          <option value="YEARLY">Yearly</option>
        </select>
      </label>
      <label className={label}>First due date<input name="nextRunOn" type="date" required className={field} /></label>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 font-semibold text-white shadow-md shadow-sky-500/25 disabled:opacity-50 sm:col-span-2">
        Add recurring expense
      </button>
    </form>
  );
}

export function PolicyForm({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: { id: string; name: string; policyLimitPaise: number | null }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const raw = String(form.get("limit") ?? "").trim();
    const policyLimitPaise = raw ? parseRupeesToPaise(raw) : null;
    if (raw && !policyLimitPaise) return setError("Enter a valid limit, or leave blank to remove it");
    setBusy(true); setError(null);
    const res = await fetch(`/api/workspaces/${workspaceId}/categories/${String(form.get("categoryId"))}/policy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ policyLimitPaise }),
    });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error ?? "Could not save policy");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
      <label className={label}>Category
        <select name="categoryId" className={field}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}{c.policyLimitPaise ? ` (limit ${formatINR(c.policyLimitPaise)})` : ""}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>Limit per claim (₹)<input name="limit" inputMode="decimal" placeholder="500" className={field} /></label>
      <div className="flex items-end">
        <button disabled={busy} className="w-full rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 font-semibold text-white shadow-md shadow-amber-500/25 disabled:opacity-50">
          Save policy
        </button>
      </div>
      {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
    </form>
  );
}
