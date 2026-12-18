"use client";

import { useState } from "react";
import { rupeesToPaise } from "@/lib/money";

const field =
  "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

export function VendorVerifyForm({ token }: { token: string }) {
  const [vendorName, setVendorName] = useState("");
  const [amount, setAmount] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <p className="rounded-lg bg-emerald-500/15 px-4 py-3">
        Thank you — your confirmation has been recorded.
      </p>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          const res = await fetch(`/api/verify/${token}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              vendorName,
              confirmedAmountPaise: rupeesToPaise(amount),
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Could not confirm");
          setDone(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not confirm");
        }
      }}
    >
      <label className="block text-sm">
        Your name
        <input className={field} value={vendorName} onChange={(e) => setVendorName(e.target.value)} required />
      </label>
      <label className="block text-sm">
        Amount you actually received (₹)
        <input className={field} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required />
      </label>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button className="w-full rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white">
        Confirm amount received
      </button>
    </form>
  );
}
