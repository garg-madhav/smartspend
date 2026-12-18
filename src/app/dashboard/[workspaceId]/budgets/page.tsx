import { redirect } from "next/navigation";
import { AlertTriangle, PiggyBank, Target } from "lucide-react";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { BudgetForm } from "@/components/budget-bank-forms";
import { StatusBadge } from "@/components/status-badge";
import { listBudgets } from "@/server/budgets-bank";
import { listCategories } from "@/server/expenses";

export const dynamic = "force-dynamic";

const emptyState =
  "rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-4 py-8 text-center text-sm text-slate-400";

function formatDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default async function BudgetsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const [budgets, categories] = await Promise.all([
    listBudgets(session.user.id, workspaceId),
    listCategories(session.user.id, workspaceId),
  ]);

  const totalLimitPaise = budgets.reduce((sum, b) => sum + b.limitPaise, 0);
  const totalSpentPaise = budgets.reduce((sum, b) => sum + b.spentPaise, 0);
  const atRisk = budgets.filter((b) => b.level !== "OK").length;

  const stats = [
    {
      label: "Budgets tracked",
      value: String(budgets.length),
      detail: budgets.length === 0 ? "Create your first below" : "across all categories",
      icon: Target,
      tone: "bg-sky-100 text-sky-700",
    },
    {
      label: "Spent against budgets",
      value: formatINR(totalSpentPaise),
      detail: `of ${formatINR(totalLimitPaise)} in limits`,
      icon: PiggyBank,
      tone: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Near or over limit",
      value: String(atRisk),
      detail: atRisk === 0 ? "All budgets are on track" : "at 80% or more of their limit",
      icon: AlertTriangle,
      tone: atRisk === 0 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700",
    },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight">Budgets</h1>
      <p className="mt-1 text-slate-300">
        Spent counts approved amounts (not claims) inside the budget period.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm"
            >
              <span className={`inline-flex rounded-xl p-2 ${stat.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-2xl font-bold">{stat.value}</p>
              <p className="text-sm font-medium text-slate-200">{stat.label}</p>
              <p className="text-sm text-slate-400">{stat.detail}</p>
            </div>
          );
        })}
      </div>

      <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <h2 className="font-semibold">New budget</h2>
        <p className="mb-4 mt-1 text-sm text-slate-400">
          Pick a category (or all of them), set a limit and the period it covers.
        </p>
        <BudgetForm workspaceId={workspaceId} categories={categories} />
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <h2 className="font-semibold">Your budgets</h2>
        {budgets.length === 0 ? (
          <p className={`mt-4 ${emptyState}`}>
            No budgets yet. Create one above to start tracking spend against a
            limit.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10">
            {budgets.map((b) => (
              <li key={b.id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{b.name}</h3>
                    <p className="text-sm text-slate-400">
                      {b.category?.name ?? "All categories"} ·{" "}
                      {b.period.toLowerCase()} · {formatDate(b.startsOn)} to{" "}
                      {formatDate(b.endsOn)}
                    </p>
                  </div>
                  <StatusBadge status={b.level} />
                </div>
                <div
                  className="mt-3 h-3 overflow-hidden rounded-full bg-white/[0.08]"
                  role="progressbar"
                  aria-valuenow={Math.min(100, b.percentUsed)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${b.name}: ${b.percentUsed}% used`}
                >
                  <div
                    className={
                      b.level === "OVER"
                        ? "h-full rounded-full bg-gradient-to-r from-rose-400 to-red-500"
                        : b.level === "WARNING"
                          ? "h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                          : "h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                    }
                    style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-slate-300">
                  <span>
                    <strong className="text-slate-50">
                      {formatINR(b.spentPaise)}
                    </strong>{" "}
                    of {formatINR(b.limitPaise)} used ({b.percentUsed}%)
                  </span>
                  <span
                    className={
                      b.remainingPaise < 0
                        ? "font-medium text-red-600"
                        : "font-medium text-emerald-700"
                    }
                  >
                    {b.remainingPaise < 0
                      ? `${formatINR(-b.remainingPaise)} over`
                      : `${formatINR(b.remainingPaise)} remaining`}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
