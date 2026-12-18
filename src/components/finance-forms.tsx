"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupeesToPaise } from "@/lib/money";

const field =
  "w-full rounded-lg border border-white/15 bg-black/40 px-3 text-slate-100 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100";
const labelCls =
  "block text-xs font-semibold uppercase tracking-wide text-slate-400";
const primaryBtn =
  "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700";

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

function useAction() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }
  return { error, run };
}

export function PayReimbursementForm({
  workspaceId,
  reimbursementId,
  remainingRupees,
}: {
  workspaceId: string;
  reimbursementId: string;
  remainingRupees: string;
}) {
  const { error, run } = useAction();
  const [amount, setAmount] = useState(remainingRupees);
  const [method, setMethod] = useState("UPI");
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () =>
          postJson(`/api/workspaces/${workspaceId}/reimbursements/${reimbursementId}/pay`, {
            amountPaise: rupeesToPaise(amount),
            method,
          }),
        );
      }}
    >
      <Labelled label="Amount (₹)" className="w-36">
        <input className={field} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
      </Labelled>
      <Labelled label="Paid via" className="w-44">
        <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
          {["UPI", "CASH", "BANK_TRANSFER", "CARD", "OTHER"].map((m) => (
            <option key={m} value={m}>{m.replaceAll("_", " ")}</option>
          ))}
        </select>
      </Labelled>
      <button className={primaryBtn}>Pay</button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}

export function CreateAdvanceForm({
  workspaceId,
  members,
}: {
  workspaceId: string;
  members: { userId: string; label: string }[];
}) {
  const { error, run } = useAction();
  const [receivedById, setReceivedById] = useState(members[0]?.userId ?? "");
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_10rem_1.4fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await postJson(`/api/workspaces/${workspaceId}/cash-advances`, {
            receivedById,
            amountPaise: rupeesToPaise(amount),
            purpose,
          });
          setAmount("");
          setPurpose("");
        });
      }}
    >
      <Labelled label="Give cash to">
        <select className={field} value={receivedById} onChange={(e) => setReceivedById(e.target.value)}>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>{m.label}</option>
          ))}
        </select>
      </Labelled>
      <Labelled label="Amount (₹)">
        <input className={field} placeholder="e.g. 5000" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
      </Labelled>
      <Labelled label="Purpose">
        <input className={field} placeholder="e.g. Fest event purchases" value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
      </Labelled>
      <button className={primaryBtn}>Give advance</button>
      {error && <p className="text-sm text-red-600 sm:col-span-2 lg:col-span-4">{error}</p>}
    </form>
  );
}

export function ReturnCashForm({
  workspaceId,
  advanceId,
}: {
  workspaceId: string;
  advanceId: string;
}) {
  const { error, run } = useAction();
  const [amount, setAmount] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await postJson(`/api/workspaces/${workspaceId}/cash-advances/${advanceId}/settlements`, {
            type: "CASH_RETURN",
            amountPaise: rupeesToPaise(amount),
          });
          setAmount("");
        });
      }}
    >
      <Labelled label="Cash returned (₹)" className="w-40">
        <input className={field} placeholder="e.g. 500" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
      </Labelled>
      <button className="shrink-0 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-medium transition hover:border-emerald-400 hover:text-emerald-700">
        Record cash return
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}

export function ConfirmSettlementButtons({
  workspaceId,
  settlementId,
}: {
  workspaceId: string;
  settlementId: string;
}) {
  const { error, run } = useAction();
  const decide = (approve: boolean) =>
    run(async () =>
      postJson(`/api/workspaces/${workspaceId}/settlements/${settlementId}/confirm`, { approve }),
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-emerald-700" onClick={() => decide(true)}>
        Confirm received
      </button>
      <button className="rounded-lg border border-red-400/30 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50" onClick={() => decide(false)}>
        Reject
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}

export function GenerateReimbursementsButton({
  workspaceId,
  expenseId,
}: {
  workspaceId: string;
  expenseId: string;
}) {
  const { error, run } = useAction();
  const router = useRouter();
  return (
    <span>
      <button
        className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-slate-700"
        onClick={() =>
          run(async () => {
            await postJson(`/api/workspaces/${workspaceId}/expenses/${expenseId}/reimbursements`, {});
            router.push(`/dashboard/${workspaceId}/finance`);
          })
        }
      >
        Generate reimbursement
      </button>
      {error && <span className="ml-2 text-sm text-red-600">{error}</span>}
    </span>
  );
}
