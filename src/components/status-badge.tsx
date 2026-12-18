const STYLES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  PARTIALLY_APPROVED: "bg-teal-100 text-teal-800",
  REJECTED: "bg-red-100 text-red-800",
  PAID: "bg-emerald-100 text-emerald-800",
  PARTIALLY_PAID: "bg-teal-100 text-teal-800",
  OPEN: "bg-amber-100 text-amber-800",
  SETTLED: "bg-emerald-100 text-emerald-800",
  MATCHED: "bg-emerald-100 text-emerald-800",
  UNMATCHED: "bg-amber-100 text-amber-800",
  IGNORED: "bg-slate-200 text-slate-300",
  PENDING_CONFIRMATION: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  POSTED: "bg-sky-100 text-sky-800",
  REVERSED: "bg-slate-200 text-slate-300",
  OK: "bg-emerald-100 text-emerald-800",
  WARNING: "bg-amber-100 text-amber-800",
  OVER: "bg-red-100 text-red-800",
  PLANNING: "bg-sky-100 text-sky-800",
  ONGOING: "bg-violet-100 text-violet-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-slate-200 text-slate-300",
  PROMISED: "bg-amber-100 text-amber-800",
  PARTIALLY_RECEIVED: "bg-teal-100 text-teal-800",
  RECEIVED: "bg-emerald-100 text-emerald-800",
  WAIVED: "bg-slate-200 text-slate-300",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        STYLES[status] ?? "bg-white/[0.08] text-slate-200"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
