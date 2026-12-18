"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/money";
import { listQueuedExpenses, removeQueuedExpense, type StoredQueuedExpense } from "@/lib/offline-db";
import { syncQueuedExpenses } from "@/lib/offline-sync";

/**
 * Shows expenses saved on THIS DEVICE that the server has not confirmed yet.
 * They are not submitted until sync succeeds.
 */
export function OfflineQueue({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [items, setItems] = useState<StoredQueuedExpense[]>([]);
  const [online, setOnline] = useState(true);

  const refresh = useCallback(async () => {
    setItems(await listQueuedExpenses(workspaceId));
  }, [workspaceId]);

  const sync = useCallback(async () => {
    const result = await syncQueuedExpenses();
    await refresh();
    if (result.synced > 0) router.refresh();
  }, [refresh, router]);

  useEffect(() => {
    setOnline(navigator.onLine);
    refresh();
    const onOnline = () => {
      setOnline(true);
      sync();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refresh, sync]);

  if (items.length === 0) return null;

  return (
    <section className="mt-6 rounded-2xl border border-amber-300 bg-amber-500/15 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">
          Saved on this device ({items.length}) — not submitted yet
        </h2>
        <button
          onClick={sync}
          disabled={!online}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {online ? "Sync now" : "Offline"}
        </button>
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        {items.map((item) => (
          <li key={item.clientId} className="flex items-center justify-between rounded-lg bg-white/[0.06] p-3 ring-1 ring-white/10">
            <span>
              {item.payload.description} · {formatINR(item.payload.claimedAmountPaise)}
              <span className="block text-xs text-slate-400">
                {item.status}
                {item.receiptBlob ? " · receipt photo stored locally" : ""}
                {item.lastError ? ` · ${item.lastError}` : ""}
              </span>
            </span>
            <button
              className="text-xs text-red-600"
              onClick={async () => {
                await removeQueuedExpense(item.clientId);
                refresh();
              }}
            >
              Discard
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
