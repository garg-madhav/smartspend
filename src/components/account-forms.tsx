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
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className={labelCls}>{label}</span>
      {children}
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

export function CreateAccountForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState("BANK");
  const [opening, setOpening] = useState("0");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_10rem_11rem_auto]"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await postJson(`/api/workspaces/${workspaceId}/accounts`, {
            name,
            type,
            openingBalancePaise: rupeesToPaise(opening || "0"),
          });
          setName("");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not create account");
        }
      }}
    >
      <Labelled label="Account name">
        <input className={field} placeholder="e.g. HDFC Current" value={name} onChange={(e) => setName(e.target.value)} required />
      </Labelled>
      <Labelled label="Account type">
        <select className={field} value={type} onChange={(e) => setType(e.target.value)}>
          {["CASH", "BANK", "WALLET", "CARD"].map((t) => (
            <option key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</option>
          ))}
        </select>
      </Labelled>
      <Labelled label="Opening balance (₹)">
        <input className={field} placeholder="0" value={opening} onChange={(e) => setOpening(e.target.value)} inputMode="decimal" />
      </Labelled>
      <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700">
        Add account
      </button>
      {error && <p className="text-sm text-red-600 sm:col-span-2 lg:col-span-4">{error}</p>}
    </form>
  );
}

export function AccountTransactionForm({
  workspaceId,
  accounts,
}: {
  workspaceId: string;
  accounts: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [kind, setKind] = useState("INCOME");
  const [toAccountId, setToAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (accounts.length === 0) return null;
  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await postJson(`/api/workspaces/${workspaceId}/accounts/${accountId}/transactions`, {
            kind,
            amountPaise: rupeesToPaise(amount),
            description,
            toAccountId: kind === "TRANSFER" ? toAccountId : undefined,
          });
          setAmount("");
          setDescription("");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not record transaction");
        }
      }}
    >
      <Labelled label="Account">
        <select className={field} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </Labelled>
      <Labelled label="Transaction type">
        <select className={field} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="INCOME">Income into account</option>
          <option value="EXPENSE">Expense from account</option>
          <option value="TRANSFER">Transfer to another account</option>
        </select>
      </Labelled>
      {kind === "TRANSFER" && (
        <Labelled label="Destination account">
          <select className={field} value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} required>
            <option value="">Choose destination…</option>
            {accounts.filter((a) => a.id !== accountId).map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Labelled>
      )}
      <Labelled label="Amount (₹)">
        <input className={field} placeholder="e.g. 10000" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
      </Labelled>
      <Labelled label="Description">
        <input className={field} placeholder="e.g. Sponsor payment received" value={description} onChange={(e) => setDescription(e.target.value)} required />
      </Labelled>
      <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-700">
        Record transaction
      </button>
      {error && <p className="text-sm text-red-600 sm:col-span-2 lg:col-span-3">{error}</p>}
    </form>
  );
}

export function ReverseEntryButton({
  workspaceId,
  entryId,
}: {
  workspaceId: string;
  entryId: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <span>
      <button
        className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium transition hover:border-red-300 hover:text-red-700"
        onClick={async () => {
          setError(null);
          try {
            await postJson(`/api/workspaces/${workspaceId}/journal/${entryId}/reverse`, {
              reason: "Correction from accounts page",
            });
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not reverse");
          }
        }}
      >
        Reverse
      </button>
      {error && <span className="ml-2 text-xs text-red-600">{error}</span>}
    </span>
  );
}
