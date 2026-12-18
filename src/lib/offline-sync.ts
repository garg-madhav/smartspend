import {
  listQueuedExpenses,
  removeQueuedExpense,
  saveQueuedExpense,
  type StoredQueuedExpense,
} from "./offline-db";
import { shouldRetry } from "./offline-queue";

/**
 * Sync the outbox FIFO. For each queued expense:
 * 1. Upload its receipt photo if one is stored locally (presign -> PUT -> complete).
 * 2. POST the expense with the SAME clientId every time. The server is
 *    idempotent on (workspaceId, clientId), so a retry after a lost response
 *    returns the existing expense instead of creating a duplicate.
 * 3. Only then remove it from the device. Until this succeeds it is clearly
 *    "saved on this device", not submitted.
 */
let syncing = false;

export async function syncQueuedExpenses(): Promise<{ synced: number; failed: number }> {
  if (syncing || typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }
  syncing = true;
  let synced = 0;
  let failed = 0;
  try {
    const queue = await listQueuedExpenses();
    for (const item of queue) {
      const ok = await syncOne(item);
      if (ok) synced++;
      else failed++;
    }
  } finally {
    syncing = false;
  }
  return { synced, failed };
}

async function syncOne(item: StoredQueuedExpense): Promise<boolean> {
  const attempts = item.attempts + 1;
  await saveQueuedExpense({ ...item, status: "SYNCING", attempts });
  try {
    const receiptIds = [...item.payload.receiptIds];
    if (item.receiptBlob && receiptIds.length === 0) {
      receiptIds.push(await uploadReceipt(item));
    }

    const res = await fetch(`/api/workspaces/${item.workspaceId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item.payload, clientId: item.clientId, receiptIds }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw Object.assign(new Error(data.error ?? `Sync failed (${res.status})`), {
        status: res.status,
      });
    }
    await removeQueuedExpense(item.clientId);
    return true;
  } catch (error) {
    const status = (error as { status?: number }).status ?? null;
    await saveQueuedExpense({
      ...item,
      attempts,
      status: shouldRetry(status) ? "QUEUED" : "FAILED",
      lastError: error instanceof Error ? error.message : "Sync failed",
    });
    return false;
  }
}

async function uploadReceipt(item: StoredQueuedExpense): Promise<string> {
  const blob = item.receiptBlob!;
  const presign = await fetch(`/api/workspaces/${item.workspaceId}/receipts/presign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: item.receiptFileName ?? "receipt.jpg",
      mimeType: item.receiptMimeType ?? blob.type,
      sizeBytes: blob.size,
    }),
  });
  const presignData = await presign.json();
  if (!presign.ok) {
    throw Object.assign(new Error(presignData.error ?? "Receipt upload unavailable"), {
      status: presign.status,
    });
  }
  const put = await fetch(presignData.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": blob.type },
    body: blob,
  });
  if (!put.ok) throw new Error("Receipt upload to storage failed");
  const complete = await fetch(
    `/api/workspaces/${item.workspaceId}/receipts/${presignData.receiptId}/complete`,
    { method: "POST" },
  );
  if (!complete.ok) throw new Error("Could not finish receipt upload");
  return presignData.receiptId;
}
