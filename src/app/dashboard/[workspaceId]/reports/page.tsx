import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { ReportCharts } from "@/components/report-charts";
import { getWorkspaceReport } from "@/server/reports";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const report = await getWorkspaceReport(session.user.id, workspaceId);
  const t = report.totals;

  const cards = [
    { label: "Claimed", value: formatINR(t.claimedPaise), tint: "border-sky-200 bg-gradient-to-br from-sky-50 to-white" },
    { label: "Approved", value: `${formatINR(t.approvedPaise)} (${t.approvalRatePercent}%)` , tint: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white" },
    { label: "Pending approvals", value: String(t.pendingCount) , tint: "border-amber-200 bg-gradient-to-br from-amber-50 to-white" },
    { label: "Reimbursements outstanding", value: formatINR(t.reimbursementOutstandingPaise) , tint: "border-indigo-200 bg-gradient-to-br from-indigo-50 to-white" },
    { label: "Cash advances outstanding", value: formatINR(t.advancesOutstandingPaise) , tint: "border-orange-200 bg-gradient-to-br from-orange-50 to-white" },
    { label: "Income (ledger)", value: formatINR(t.incomePaise) , tint: "border-teal-200 bg-gradient-to-br from-teal-50 to-white" },
    { label: "Open verification flags", value: String(t.openFlags) , tint: "border-rose-200 bg-gradient-to-br from-rose-50 to-white" },
    { label: "Unmatched bank rows", value: String(t.unmatchedBank) , tint: "border-violet-200 bg-gradient-to-br from-violet-50 to-white" },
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
            <p className="text-xs uppercase tracking-wide text-slate-500">{card.label}</p>
            <p className="mt-1 text-lg font-bold">{card.value}</p>
          </article>
        ))}
      </div>

      <div className="mt-6">
        <ReportCharts monthly={report.monthly} categories={report.categories} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Category breakdown</h2>
          {report.categories.length === 0 && <p className="text-sm text-slate-500">No approved expenses yet.</p>}
          <ul className="space-y-1 text-sm">
            {report.categories.map((c) => (
              <li key={c.category} className="flex justify-between">
                <span>{c.category}</span>
                <span>{formatINR(c.totalPaise)} · {c.percent}%</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Top submitters (approved)</h2>
          {report.topSubmitters.length === 0 && <p className="text-sm text-slate-500">No approved expenses yet.</p>}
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
    </main>
  );
}
