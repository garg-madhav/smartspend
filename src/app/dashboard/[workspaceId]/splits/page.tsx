import { redirect } from "next/navigation";
import { ArrowDownCircle, ArrowUpCircle, CalendarClock, Scale, ShieldAlert } from "lucide-react";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { can } from "@/lib/permissions";
import { requireWorkspaceMember } from "@/server/workspaces";
import { listRecurring, overPolicyExpenses, runDueRecurring, settleUpSummary } from "@/server/phase10";
import { PolicyForm, RecurringForm } from "@/components/phase10-forms";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function SplitsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const membership = await requireWorkspaceMember(session.user.id, workspaceId);
  await runDueRecurring(session.user.id, workspaceId);
  const [balances, recurring, categories, overPolicy] = await Promise.all([
    settleUpSummary(session.user.id, workspaceId),
    listRecurring(session.user.id, workspaceId),
    db.category.findMany({ where: { workspaceId }, orderBy: { name: "asc" } }),
    overPolicyExpenses(session.user.id, workspaceId),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight">Splits, recurring & policies</h1>
      <p className="mt-1 text-slate-300">
        Who owes whom for shared costs, bills that repeat, and spending limits per category.
      </p>

      <section className="mt-8 rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <Scale className="h-5 w-5 text-violet-600" /> Settle up — who owes whom
        </h2>
        {balances.length === 0 ? (
          <p className="mt-3 text-sm text-slate-300">
            All settled. Split a shared expense (team lunch, cab) from its detail page and balances appear here.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {balances.map((b) => (
              <li key={b.userId} className="flex items-center justify-between rounded-xl bg-black/30 ring-1 ring-white/10 p-4 shadow-sm">
                <span className="font-medium">{b.name}</span>
                {b.netPaise >= 0 ? (
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <ArrowDownCircle className="h-4 w-4" /> gets {formatINR(b.netPaise)}
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 font-semibold text-rose-700">
                    <ArrowUpCircle className="h-4 w-4" /> pays {formatINR(-b.netPaise)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-indigo-500/10 p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <CalendarClock className="h-5 w-5 text-sky-600" /> Recurring expenses
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Rent, internet, subscriptions — created automatically as pending expenses when due, so approval still applies.
        </p>
        {recurring.length > 0 && (
          <ul className="mt-4 space-y-2">
            {recurring.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 ring-1 ring-white/10 p-4 shadow-sm">
                <span>
                  <span className="font-medium">{r.merchant ?? r.description}</span>
                  <span className="block text-sm text-slate-400">
                    {r.frequency.toLowerCase()} · next {r.nextRunOn.toLocaleDateString("en-IN")}
                    {r.category ? ` · ${r.category.name}` : ""}
                  </span>
                </span>
                <span className="font-semibold">{formatINR(r.amountPaise)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 rounded-xl bg-black/30 ring-1 ring-white/10 p-4 shadow-sm">
          <RecurringForm workspaceId={workspaceId} categories={categories} />
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/20 to-orange-500/10 p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="h-5 w-5 text-amber-600" /> Spending policies
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Set a limit per category (e.g. Food ₹500 per claim). Claims above it are flagged for review — never auto-rejected.
        </p>
        {overPolicy.length > 0 && (
          <ul className="mt-4 space-y-2">
            {overPolicy.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 ring-1 ring-white/10 p-4 shadow-sm">
                <span>
                  <span className="font-medium">{e.merchant ?? e.description}</span>
                  <span className="block text-sm text-slate-400">
                    {e.category?.name} limit {formatINR(e.category?.policyLimitPaise ?? 0)} · by {e.submittedBy.name ?? e.submittedBy.email}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={e.status} />
                  <span className="font-semibold text-rose-700">{formatINR(e.claimedAmountPaise)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {can(membership.role, "finance:manage") && (
          <div className="mt-4 rounded-xl bg-black/30 ring-1 ring-white/10 p-4 shadow-sm">
            <PolicyForm workspaceId={workspaceId} categories={categories} />
          </div>
        )}
      </section>
    </main>
  );
}
