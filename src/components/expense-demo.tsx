"use client";

import { useMemo, useState } from "react";
import { formatINR, reimbursementDuePaise, rupeesToPaise } from "@/lib/money";

/**
 * Interactive demo of the core idea:
 * claimed != approved != reimbursed. Try claiming ₹200 for a ₹150 auto ride.
 */
export function ExpenseDemo() {
  const [claimed, setClaimed] = useState("200");
  const [approved, setApproved] = useState("150");
  const [reimbursed, setReimbursed] = useState("0");

  const due = useMemo(() => {
    try {
      return reimbursementDuePaise({
        approvedPaise: rupeesToPaise(approved || "0"),
        personallyPaidPaise: rupeesToPaise(claimed || "0"),
        alreadyReimbursedPaise: rupeesToPaise(reimbursed || "0"),
      });
    } catch {
      return null;
    }
  }, [claimed, approved, reimbursed]);

  const field =
    "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-6 backdrop-blur shadow-sm">
      <h3 className="font-semibold">Try it: claimed vs approved vs reimbursed</h3>
      <p className="mt-1 text-sm text-slate-300">
        A member claims ₹200 for an auto ride. The approver accepts ₹150.
        Approval is not payment — reimbursement is calculated from the approved amount.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          Claimed (₹)
          <input className={field} value={claimed} onChange={(e) => setClaimed(e.target.value)} inputMode="decimal" />
        </label>
        <label className="text-sm">
          Approved (₹)
          <input className={field} value={approved} onChange={(e) => setApproved(e.target.value)} inputMode="decimal" />
        </label>
        <label className="text-sm">
          Already reimbursed (₹)
          <input className={field} value={reimbursed} onChange={(e) => setReimbursed(e.target.value)} inputMode="decimal" />
        </label>
      </div>
      <p className="mt-4 rounded-lg bg-emerald-500/15 px-4 py-3 text-sm">
        Still owed to the member:{" "}
        <strong>{due === null ? "Enter valid amounts" : formatINR(due)}</strong>
      </p>
    </div>
  );
}
