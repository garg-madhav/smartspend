/** Pure offline-queue rules (unit-tested). Storage/sync live in offline-db/sync. */

export type QueuedExpenseStatus = "QUEUED" | "SYNCING" | "FAILED";

export type QueuedExpense = {
  clientId: string; // UUID generated on device — server idempotency key
  workspaceId: string;
  payload: {
    merchant?: string;
    description: string;
    categoryId?: string;
    claimedAmountPaise: number;
    expenseDate: string;
    receiptIds: string[];
    journeyFrom?: string;
    journeyTo?: string;
    distanceMeters?: number;
  };
  receiptFileName?: string;
  receiptMimeType?: string;
  status: QueuedExpenseStatus;
  attempts: number;
  lastError?: string;
  createdAt: number;
};

/** Exponential backoff with a cap: 5s, 10s, 20s, … max 5 minutes. */
export function nextRetryDelayMs(attempts: number): number {
  return Math.min(5_000 * 2 ** Math.max(0, attempts - 1), 5 * 60_000);
}

/**
 * Retry network failures and server 5xx. Do NOT auto-retry 4xx validation/
 * permission errors — the user must fix those; keep them visible as FAILED.
 */
export function shouldRetry(httpStatus: number | null): boolean {
  if (httpStatus === null) return true; // network error / offline
  return httpStatus >= 500 || httpStatus === 408 || httpStatus === 429;
}

/** Queue is FIFO and de-duplicated by clientId (re-saving updates in place). */
export function upsertQueue(
  queue: QueuedExpense[],
  item: QueuedExpense,
): QueuedExpense[] {
  const existing = queue.findIndex((q) => q.clientId === item.clientId);
  if (existing === -1) return [...queue, item].sort((a, b) => a.createdAt - b.createdAt);
  const copy = [...queue];
  copy[existing] = item;
  return copy;
}
