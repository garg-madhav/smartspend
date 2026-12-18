"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/invitations/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(
        res.status === 401
          ? "Please sign in (or create an account) with the invited email first, then open this link again."
          : data.error ?? "Could not accept invitation",
      );
      return;
    }
    router.push(`/dashboard/${data.workspaceId}`);
    router.refresh();
  }

  return (
    <div>
      <button
        onClick={accept}
        disabled={busy}
        className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {busy ? "Joining…" : "Accept invitation"}
      </button>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
