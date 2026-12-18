import type { QueuedExpense } from "./offline-queue";

/**
 * Tiny IndexedDB wrapper for the offline outbox.
 * Stores queued expenses AND their receipt photo Blob, so both survive
 * closing the app with no internet. Local-only until sync confirms.
 */
const DB_NAME = "smartspend-offline";
const STORE = "outbox";

export type StoredQueuedExpense = QueuedExpense & { receiptBlob?: Blob };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "clientId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const request = run(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export async function saveQueuedExpense(item: StoredQueuedExpense): Promise<void> {
  await tx("readwrite", (store) => store.put(item));
}

export async function listQueuedExpenses(
  workspaceId?: string,
): Promise<StoredQueuedExpense[]> {
  const all = await tx<StoredQueuedExpense[]>("readonly", (store) => store.getAll());
  return all
    .filter((i) => !workspaceId || i.workspaceId === workspaceId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function removeQueuedExpense(clientId: string): Promise<void> {
  await tx("readwrite", (store) => store.delete(clientId));
}
