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

export function ApprovalForm({
  workspaceId,
  expenseId,
  claimedRupees,
  version,
}: {
  workspaceId: string;
  expenseId: string;
  claimedRupees: string;
  version: number;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(claimedRupees);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function decide(approvedAmountPaise: number) {
    setError(null);
    try {
      await postJson(`/api/workspaces/${workspaceId}/expenses/${expenseId}/approve`, {
        approvedAmountPaise,
        note: note || undefined,
        expectedVersion: version,
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save decision");
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Approved amount (₹) — claim is ₹{claimedRupees}
          <input className={field} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        </label>
        <label className="block text-sm">
          Note (optional)
          <input className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Fare estimate was ₹150" />
        </label>
      </div>
      <div className="flex gap-2">
        <button
          className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white"
          onClick={() => {
            try {
              decide(rupeesToPaise(amount));
            } catch {
              setError("Enter a valid approved amount");
            }
          }}
        >
          Approve
        </button>
        <button
          className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white"
          onClick={() => decide(0)}
        >
          Reject
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Approving less than claimed marks it partially approved. Approval does not pay anyone —
        reimbursement is separate.
      </p>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

type Row = { source: string; method: string; amount: string; reference: string };

export function PaymentForm({
  workspaceId,
  expenseId,
}: {
  workspaceId: string;
  expenseId: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([
    { source: "PERSONAL", method: "CASH", amount: "", reference: "" },
  ]);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const allocations = rows.map((r) => ({
        source: r.source,
        method: r.method,
        amountPaise: rupeesToPaise(r.amount),
        reference: r.reference || undefined,
      }));
      await postJson(`/api/workspaces/${workspaceId}/expenses/${expenseId}/payments`, {
        allocations,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record payments");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {rows.map((row, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-4">
          <select
            className={field}
            value={row.source}
            onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, source: e.target.value } : r)))}
          >
            <option value="PERSONAL">Paid personally (me)</option>
            <option value="WORKSPACE">Workspace funds</option>
          </select>
          <select
            className={field}
            value={row.method}
            onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, method: e.target.value } : r)))}
          >
            {["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"].map((m) => (
              <option key={m} value={m}>
                {m.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          <input
            className={field}
            placeholder="Amount ₹"
            value={row.amount}
            onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))}
            inputMode="decimal"
            required
          />
          <input
            className={field}
            placeholder="Reference (optional)"
            value={row.reference}
            onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, reference: e.target.value } : r)))}
          />
        </div>
      ))}
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          onClick={() => setRows([...rows, { source: "PERSONAL", method: "UPI", amount: "", reference: "" }])}
        >
          + Add split
        </button>
        <button className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white">
          Record payment(s)
        </button>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </form>
  );
}

export function CommentForm({
  workspaceId,
  expenseId,
}: {
  workspaceId: string;
  expenseId: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await postJson(`/api/workspaces/${workspaceId}/expenses/${expenseId}/comments`, { body });
      setBody("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not comment");
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <input
        className={field}
        placeholder="Add a comment…"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        required
      />
      <button className="shrink-0 rounded-lg bg-slate-900 px-4 py-2 font-medium text-white">
        Comment
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
