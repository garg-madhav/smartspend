"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupeesToPaise } from "@/lib/money";
import { saveQueuedExpense } from "@/lib/offline-db";
import { syncQueuedExpenses } from "@/lib/offline-sync";

type Category = { id: string; name: string };

const field =
  "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

export function ExpenseForm({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: Category[];
}) {
  const router = useRouter();
  const [merchant, setMerchant] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState("");
  const [journeyFrom, setJourneyFrom] = useState("");
  const [journeyTo, setJourneyTo] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [receiptIds, setReceiptIds] = useState<string[]>([]);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function uploadReceipt(file: File) {
    setReceiptFile(file);
    if (!navigator.onLine) {
      setNotice("You're offline — the receipt photo will be stored on this device and uploaded when you reconnect.");
      return;
    }
    setError(null);
    setNotice("Uploading receipt…");
    const presign = await fetch(`/api/workspaces/${workspaceId}/receipts/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
    });
    const presignData = await presign.json();
    if (!presign.ok) {
      setNotice(null);
      return setError(presignData.error ?? "Receipt upload is not available");
    }
    const put = await fetch(presignData.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!put.ok) {
      setNotice(null);
      return setError("Upload to storage failed — you can still submit without a receipt");
    }
    const complete = await fetch(
      `/api/workspaces/${workspaceId}/receipts/${presignData.receiptId}/complete`,
      { method: "POST" },
    );
    const data = await complete.json();
    if (!complete.ok) {
      setNotice(null);
      return setError(data.error ?? "Could not finish receipt upload");
    }
    setReceiptIds((ids) => [...ids, data.receiptId]);

    // Pre-fill from AI extraction. The user checks and corrects everything —
    // extraction is a suggestion, never an approval.
    const extracted = data.extractedData;
    if (data.extractionStatus === "SUCCEEDED" && extracted) {
      if (extracted.merchant) setMerchant(extracted.merchant);
      if (extracted.date) setDate(extracted.date);
      if (extracted.total) setAmount(extracted.total);
      const match = categories.find(
        (c) => c.name.toLowerCase() === String(extracted.suggestedCategory ?? "").toLowerCase(),
      );
      if (match) setCategoryId(match.id);
      setNotice("Receipt read by AI — please check the filled values before submitting.");
    } else {
      setNotice("Receipt attached. Fill the details manually.");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let claimedAmountPaise: number;
    try {
      claimedAmountPaise = rupeesToPaise(amount);
    } catch {
      return setError("Enter a valid amount, e.g. 250 or 250.50");
    }
    const clientId = crypto.randomUUID();
    if (!navigator.onLine) {
      await saveQueuedExpense({
        clientId,
        workspaceId,
        payload: {
          merchant: merchant || undefined,
          description,
          categoryId: categoryId || undefined,
          claimedAmountPaise,
          expenseDate: date,
          receiptIds,
          journeyFrom: journeyFrom || undefined,
          journeyTo: journeyTo || undefined,
          distanceMeters: distanceKm ? Math.round(Number(distanceKm) * 1000) : undefined,
        },
        receiptBlob: receiptIds.length === 0 ? receiptFile ?? undefined : undefined,
        receiptFileName: receiptFile?.name,
        receiptMimeType: receiptFile?.type,
        status: "QUEUED",
        attempts: 0,
        createdAt: Date.now(),
      });
      router.push(`/dashboard/${workspaceId}/expenses`);
      router.refresh();
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/workspaces/${workspaceId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchant: merchant || undefined,
        description,
        categoryId: categoryId || undefined,
        claimedAmountPaise,
        expenseDate: date,
        journeyFrom: journeyFrom || undefined,
        journeyTo: journeyTo || undefined,
        distanceMeters: distanceKm ? Math.round(Number(distanceKm) * 1000) : undefined,
        clientId,
        receiptIds,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Could not submit expense");
    router.push(`/dashboard/${workspaceId}/expenses`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block text-sm">
        Receipt photo (optional)
        <input
          className={field}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => e.target.files?.[0] && uploadReceipt(e.target.files[0])}
        />
      </label>
      {notice && <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm">{notice}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Merchant
          <input className={field} value={merchant} onChange={(e) => setMerchant(e.target.value)} />
        </label>
        <label className="block text-sm">
          Amount claimed (₹)
          <input
            className={field}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            required
          />
        </label>
        <label className="block text-sm">
          Date
          <input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="block text-sm">
          Category
          <select className={field} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm">
          Journey from (travel)
          <input className={field} value={journeyFrom} onChange={(e) => setJourneyFrom(e.target.value)} placeholder="College gate" />
        </label>
        <label className="block text-sm">
          Journey to
          <input className={field} value={journeyTo} onChange={(e) => setJourneyTo(e.target.value)} placeholder="Vendor office" />
        </label>
        <label className="block text-sm">
          Distance (km)
          <input className={field} value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} inputMode="decimal" placeholder="8" />
        </label>
      </div>
      <label className="block text-sm">
        Description / purpose
        <textarea
          className={field}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={3}
          placeholder="e.g. Auto fare to vendor meeting"
        />
      </label>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button
        disabled={busy}
        className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {busy ? "Submitting…" : "Submit expense for approval"}
      </button>
    </form>
  );
}
