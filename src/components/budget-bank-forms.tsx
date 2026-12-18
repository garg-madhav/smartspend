"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupeesToPaise } from "@/lib/money";

const field =
  "w-full rounded-lg border border-white/15 bg-black/40 px-3 text-slate-100 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100";
const labelCls =
  "block text-xs font-semibold uppercase tracking-wide text-slate-400";

function Labelled({
  label,
  children,
  className = "",
  hint,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className={labelCls}>{label}</span>
      {children}
      {hint && <span className="block text-xs normal-case tracking-normal text-slate-400">{hint}</span>}
    </label>
  );
}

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
      className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3"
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
      <Labelled label="Budget name">
        <input className={field} placeholder="e.g. December travel" value={name} onChange={(e) => setName(e.target.value)} required />
      </Labelled>
      <Labelled label="Category">
        <select className={field} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Labelled>
      <Labelled label="Spending limit (₹)">
        <input className={field} placeholder="e.g. 25000" value={limit} onChange={(e) => setLimit(e.target.value)} inputMode="decimal" required />
      </Labelled>
      <Labelled label="Period starts">
        <input className={field} type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} required />
      </Labelled>
      <Labelled label="Period ends">
        <input className={field} type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} required />
      </Labelled>
      <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700">
        Create budget
      </button>
      {error && <p className="text-sm text-red-600 sm:col-span-2 lg:col-span-3">{error}</p>}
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
    <div className="space-y-4">
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Labelled label="Bank account">
          <select className={field} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Labelled>
        <Labelled
          label="Statement CSV file"
          hint="Choosing a file imports it straight away. Re-importing the same statement is safe — duplicates are skipped."
        >
          <input
            className={field + " file:mr-3 file:rounded-md file:border-0 file:bg-emerald-500/15 file:px-3 file:py-1 file:text-sm file:font-medium file:text-emerald-700"}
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
        </Labelled>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
        <button
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-700"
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
        <p className="text-sm text-slate-400">
          Matches imported rows to ledger entries by amount and date.
        </p>
      </div>
      {message && <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm text-emerald-100">{message}</p>}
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
      className="rounded-lg border border-white/10 bg-white/[0.06] backdrop-blur px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-white/15 hover:text-slate-50"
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
