import { describe, expect, it } from "vitest";
import { nextRetryDelayMs, shouldRetry, upsertQueue, type QueuedExpense } from "./offline-queue";

const item = (clientId: string, createdAt: number): QueuedExpense => ({
  clientId,
  workspaceId: "ws1",
  payload: { description: "Auto fare", claimedAmountPaise: 15000, expenseDate: "2026-12-18", receiptIds: [] },
  status: "QUEUED",
  attempts: 0,
  createdAt,
});

describe("offline queue", () => {
  it("backs off exponentially with a cap", () => {
    expect(nextRetryDelayMs(1)).toBe(5000);
    expect(nextRetryDelayMs(3)).toBe(20000);
    expect(nextRetryDelayMs(20)).toBe(300000);
  });

  it("retries network/5xx but not validation errors", () => {
    expect(shouldRetry(null)).toBe(true);
    expect(shouldRetry(503)).toBe(true);
    expect(shouldRetry(400)).toBe(false);
    expect(shouldRetry(403)).toBe(false);
  });

  it("dedupes by clientId and keeps FIFO order", () => {
    let queue = upsertQueue([], item("b", 2));
    queue = upsertQueue(queue, item("a", 1));
    queue = upsertQueue(queue, { ...item("b", 2), attempts: 3 });
    expect(queue.map((q) => q.clientId)).toEqual(["a", "b"]);
    expect(queue[1].attempts).toBe(3);
  });
});
