"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupeesToPaise } from "@/lib/money";

const field =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

export function BudgetForm({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const now = new Date();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [limit, setLimit] = useState("");
  const [startsOn, setStartsOn] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`,
  );
  const [endsOn, setEndsOn] = useState(
    new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10),
  );
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await postJson(`/api/workspaces/${workspaceId}/budgets`, {
            name,
            categoryId: categoryId || undefined,
            period: "MONTHLY",
            limitPaise: rupeesToPaise(limit),
            startsOn,
            endsOn,
          });
          setName("");
          setLimit("");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        }
      }}
    >
      <input className={field} placeholder="Budget name, e.g. December travel" value={name} onChange={(e) => setName(e.target.value)} required />
      <select className={field} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <input className={field} placeholder="Limit (₹)" value={limit} onChange={(e) => setLimit(e.target.value)} inputMode="decimal" required />
      <div className="flex gap-2">
        <input className={field} type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} required />
        <input className={field} type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} required />
      </div>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <button className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white sm:col-span-2">
        Create budget
      </button>
    </form>
  );
}

export function BankImportForm({
  workspaceId,
  accounts,
}: {
  workspaceId: string;
  accounts: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <select className={field} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>{a.name}</option>
        ))}
      </select>
      <input
        className={field}
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file || !accountId) return;
          setError(null);
          setMessage(null);
          try {
            const csv = await file.text();
            const result = await postJson(`/api/workspaces/${workspaceId}/bank/import`, {
              financialAccountId: accountId,
              fileName: file.name,
              csv,
            });
            setMessage(
              `Imported ${result.imported} rows, ${result.duplicates} duplicates skipped, ${result.skipped} unreadable rows.`,
            );
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Import failed");
          }
        }}
      />
      <button
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        onClick={async () => {
          setError(null);
          try {
            const result = await postJson(`/api/workspaces/${workspaceId}/bank/auto-match`, {});
            setMessage(`Auto-matched ${result.matched} transactions, ${result.remaining} still unmatched.`);
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Auto-match failed");
          }
        }}
      >
        Auto-match with ledger
      </button>
      {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm">{message}</p>}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function IgnoreBankRow({
  workspaceId,
  transactionId,
}: {
  workspaceId: string;
  transactionId: string;
}) {
  const router = useRouter();
  return (
    <button
      className="text-xs text-slate-500 underline"
      onClick={async () => {
        await postJson(
          `/api/workspaces/${workspaceId}/bank/transactions/${transactionId}/match`,
          { ignore: true },
        );
        router.refresh();
      }}
    >
      Ignore
    </button>
  );
}
