import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { ReportCharts } from "@/components/report-charts";
import { getWorkspaceReport } from "@/server/reports";
import { phase12Insights } from "@/server/phase12";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const report = await getWorkspaceReport(session.user.id, workspaceId);
  const insights = await phase12Insights(session.user.id, workspaceId);
  const t = report.totals;

  const cards = [
    { label: "Claimed", value: formatINR(t.claimedPaise), tint: "border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-white/5" },
    { label: "Approved", value: `${formatINR(t.approvedPaise)} (${t.approvalRatePercent}%)` , tint: "border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 to-white/5" },
    { label: "Pending approvals", value: String(t.pendingCount) , tint: "border-amber-400/30 bg-gradient-to-br from-amber-500/20 to-white/5" },
    { label: "Reimbursements outstanding", value: formatINR(t.reimbursementOutstandingPaise) , tint: "border-indigo-400/30 bg-gradient-to-br from-indigo-500/20 to-white/5" },
    { label: "Cash advances outstanding", value: formatINR(t.advancesOutstandingPaise) , tint: "border-orange-400/30 bg-gradient-to-br from-orange-500/20 to-white/5" },
    { label: "Income (ledger)", value: formatINR(t.incomePaise) , tint: "border-teal-400/30 bg-gradient-to-br from-teal-500/20 to-white/5" },
    { label: "Open verification flags", value: String(t.openFlags) , tint: "border-rose-400/30 bg-gradient-to-br from-rose-500/20 to-white/5" },
    { label: "Unmatched bank rows", value: String(t.unmatchedBank) , tint: "border-violet-400/30 bg-gradient-to-br from-violet-500/20 to-white/5" },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <Link href={`/dashboard/${workspaceId}`} className="text-sm text-emerald-700">
        ← Workspace
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Reports &amp; dashboard</h1>
        <a
          href={`/api/workspaces/${workspaceId}/reports/export`}
          className="rounded-lg bg-gradient-to-r from-emerald-500 to-sky-600 px-4 py-2 shadow-md shadow-emerald-500/25 text-sm font-medium text-white"
        >
          Export expenses CSV
        </a>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className={`rounded-2xl border p-4 shadow-sm ${card.tint}`}>
            <p className="text-xs uppercase tracking-wide text-slate-400">{card.label}</p>
            <p className="mt-1 text-lg font-bold">{card.value}</p>
          </article>
        ))}
      </div>

      <div className="mt-6">
        <ReportCharts monthly={report.monthly} categories={report.categories} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
          <h2 className="mb-3 font-semibold">Category breakdown</h2>
          {report.categories.length === 0 && <p className="text-sm text-slate-400">No approved expenses yet.</p>}
          <ul className="space-y-1 text-sm">
            {report.categories.map((c) => (
              <li key={c.category} className="flex justify-between">
                <span>{c.category}</span>
                <span>{formatINR(c.totalPaise)} · {c.percent}%</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
          <h2 className="mb-3 font-semibold">Top submitters (approved)</h2>
          {report.topSubmitters.length === 0 && <p className="text-sm text-slate-400">No approved expenses yet.</p>}
          <ul className="space-y-1 text-sm">
            {report.topSubmitters.map((s) => (
              <li key={s.name} className="flex justify-between">
                <span>{s.name}</span>
                <span>{formatINR(s.totalPaise)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/15 to-white/[0.04] p-5 backdrop-blur">
          <h2 className="font-bold">🧾 GST input credit</h2>
          <p className="mt-2 text-3xl font-extrabold">{formatINR(insights.gst.totalGstPaise)}</p>
          <p className="mt-1 text-sm text-slate-300">GST on {insights.gst.count} approved expense(s) — claimable as input credit. Record GST on bills to grow this.</p>
        </div>
        <div className="rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-500/15 to-white/[0.04] p-5 backdrop-blur">
          <h2 className="font-bold">⏰ Approval reminders</h2>
          {insights.reminders.length === 0 ? <p className="mt-2 text-sm text-slate-300">No claim has waited 3+ days. Approvers are on top of it 🎉</p> :
            <ul className="mt-2 space-y-2 text-sm">{insights.reminders.map((r) => (
              <li key={r.id}><Link className="text-amber-200 underline" href={`/dashboard/${workspaceId}/expenses/${r.id}`}>{r.expense.merchant ?? r.expense.description}</Link> — {formatINR(r.expense.claimedAmountPaise)}, waiting {r.daysWaiting} days</li>))}</ul>}
        </div>
        <div className="rounded-3xl border border-rose-400/25 bg-gradient-to-br from-rose-500/15 to-white/[0.04] p-5 backdrop-blur">
          <h2 className="font-bold">🔍 Possible duplicates</h2>
          {insights.dupPairs.length === 0 ? <p className="mt-2 text-sm text-slate-300">No same-amount, same-shop claims within 7 days. Clean books ✓</p> :
            <ul className="mt-2 space-y-2 text-sm">{insights.dupPairs.map((p, i) => (
              <li key={i}>{p.a.merchant} {formatINR(p.a.claimedAmountPaise)} claimed twice by {p.a.submittedBy.name ?? p.a.submittedBy.email} — please check, it may be genuine.</li>))}</ul>}
        </div>
      </section>
    </main>
  );
}
