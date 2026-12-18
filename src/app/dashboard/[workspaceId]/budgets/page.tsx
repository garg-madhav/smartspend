import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { BudgetForm } from "@/components/budget-bank-forms";
import { listBudgets } from "@/server/budgets-bank";
import { listCategories } from "@/server/expenses";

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

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link href={`/dashboard/${workspaceId}`} className="text-sm text-emerald-700">
        ← Workspace
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Budgets</h1>
      <p className="mt-1 text-sm text-slate-600">
        Spent counts approved amounts (not claims) inside the budget period.
      </p>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold">New budget</h2>
        <BudgetForm workspaceId={workspaceId} categories={categories} />
      </section>

      <div className="mt-6 space-y-3">
        {budgets.length === 0 && <p className="text-slate-500">No budgets yet.</p>}
        {budgets.map((b) => (
          <article key={b.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex justify-between">
              <div>
                <h3 className="font-semibold">{b.name}</h3>
                <p className="text-sm text-slate-500">
                  {b.category?.name ?? "All categories"} · {b.period.toLowerCase()}
                </p>
              </div>
              <span
                className={
                  b.level === "OVER"
                    ? "font-semibold text-red-600"
                    : b.level === "WARNING"
                      ? "font-semibold text-amber-600"
                      : "font-semibold text-emerald-700"
                }
              >
                {b.level}
              </span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className={
                  b.level === "OVER"
                    ? "h-full bg-red-500"
                    : b.level === "WARNING"
                      ? "h-full bg-amber-500"
                      : "h-full bg-emerald-500"
                }
                style={{ width: `${Math.min(100, b.percentUsed)}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {formatINR(b.spentPaise)} of {formatINR(b.limitPaise)} used ({b.percentUsed}%) ·{" "}
              {formatINR(b.remainingPaise)} remaining
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
