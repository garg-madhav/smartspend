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
      className="flex flex-wrap gap-2"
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
      <input className={field + " w-32"} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Amount in rupees" />
      <select className={field + " w-auto"} value={method} onChange={(e) => setMethod(e.target.value)}>
        {["UPI", "CASH", "BANK_TRANSFER", "CARD", "OTHER"].map((m) => (
          <option key={m} value={m}>{m.replaceAll("_", " ")}</option>
        ))}
      </select>
      <button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white">Pay</button>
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
      className="grid gap-2 sm:grid-cols-4"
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
      <select className={field} value={receivedById} onChange={(e) => setReceivedById(e.target.value)}>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>{m.label}</option>
        ))}
      </select>
      <input className={field} placeholder="Amount ₹" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
      <input className={field} placeholder="Purpose, e.g. Fest event" value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
      <button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white">Give advance</button>
      {error && <p className="text-sm text-red-600 sm:col-span-4">{error}</p>}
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
      className="flex gap-2"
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
      <input className={field + " w-32"} placeholder="Return ₹" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
      <button className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm">Record cash return</button>
      {error && <p className="text-sm text-red-600">{error}</p>}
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
    <span className="inline-flex gap-2">
      <button className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-medium text-white" onClick={() => decide(true)}>
        Confirm received
      </button>
      <button className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white" onClick={() => decide(false)}>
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
        className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white"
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
