"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function UpiIdForm({ current }: { current: string | null }) {
  const router = useRouter(); const [upiId, setUpiId] = useState(current ?? ""); const [msg, setMsg] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const res = await fetch("/api/profile/upi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ upiId }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(data.error ?? "Could not save"); return; }
    setMsg("Saved ✓ Teammates can now pay you by UPI in one tap."); router.refresh();
  }
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2">
      <label className="min-w-52 flex-1 text-sm">Your UPI ID (for one-tap reimbursement)
        <input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourname@okhdfc" className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5" />
      </label>
      <button className="rounded-xl bg-gradient-to-r from-emerald-500 to-sky-600 px-4 py-2.5 font-semibold text-white active:scale-95">Save UPI ID</button>
      {msg && <p className="w-full text-sm text-emerald-300">{msg}</p>}
    </form>
  );
}
