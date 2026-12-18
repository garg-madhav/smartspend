"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

async function postJson(url: string, body: unknown, method = "POST") {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

export function VerificationActions({
  workspaceId,
  expenseId,
  members,
  isWitness,
}: {
  workspaceId: string;
  expenseId: string;
  members: { userId: string; label: string }[];
  isWitness: boolean;
}) {
  const router = useRouter();
  const [witnessUserId, setWitnessUserId] = useState(members[0]?.userId ?? "");
  const [verifyPath, setVerifyPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  const base = `/api/workspaces/${workspaceId}/expenses/${expenseId}`;
  const field =
    "rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white"
          onClick={() => run(async () => { await postJson(`${base}/verify`, {}); })}
        >
          Run verification checks
        </button>
        <button
          className="rounded-lg border border-white/15 px-3 py-2 text-sm"
          onClick={() =>
            run(async () => {
              const data = await postJson(`${base}/vendor-confirmation`, {});
              setVerifyPath(data.verifyPath);
            })
          }
        >
          Driver/vendor confirmation link
        </button>
      </div>
      {verifyPath && (
        <p className="break-all rounded-lg bg-emerald-500/15 px-3 py-2 text-sm">
          Show this link/QR to the driver or vendor (valid 48 hours):{" "}
          <strong>{verifyPath}</strong>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <select className={field} value={witnessUserId} onChange={(e) => setWitnessUserId(e.target.value)}>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>{m.label}</option>
          ))}
        </select>
        <button
          className="rounded-lg border border-white/15 px-3 py-2 text-sm"
          onClick={() => run(async () => { await postJson(`${base}/witness`, { witnessUserId }); })}
        >
          Request witness
        </button>
        {isWitness && (
          <>
            <button
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white"
              onClick={() => run(async () => { await postJson(`${base}/witness`, { confirm: true }, "PATCH"); })}
            >
              I confirm this expense
            </button>
            <button
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white"
              onClick={() => run(async () => { await postJson(`${base}/witness`, { confirm: false }, "PATCH"); })}
            >
              I cannot confirm
            </button>
          </>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
