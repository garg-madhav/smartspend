import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { HttpError } from "@/server/workspaces";
import { listExpenses } from "@/server/expenses";
import { OfflineQueue } from "@/components/offline-queue";
import { StatusBadge } from "@/components/status-badge";
import { CategoryIcon, categoryColor } from "@/components/category-chip";

export const dynamic = "force-dynamic";

export default async function ExpensesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;

  let expenses;
  try {
    expenses = await listExpenses(session.user.id, workspaceId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Expenses</h1>
        <Link
          href={`/dashboard/${workspaceId}/expenses/new`}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white"
        >
          New expense
        </Link>
      </div>

      <OfflineQueue workspaceId={workspaceId} />
      <div className="mt-6 space-y-3">
        {expenses.length === 0 && (
          <p className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10 text-slate-300">No expenses yet.</p>
        )}
        {expenses.map((e) => (
          <Link key={e.id} href={`/dashboard/${workspaceId}/expenses/${e.id}`} className="block rounded-2xl border border-white/10 border-l-4 bg-white/90 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              style={{ borderLeftColor: categoryColor(e.category?.name) }}>
            <div className="flex items-center gap-3">
              <CategoryIcon category={e.category?.name} />
              <span className="min-w-0 flex-1 truncate font-medium">{e.merchant ?? e.description}</span>
              <span className="font-semibold">{formatINR(e.claimedAmountPaise)}</span>
            </div>
            <p className="mt-1 text-sm text-slate-300">
              {e.description} · {e.category?.name ?? "Uncategorised"} ·{" "}
              {new Date(e.expenseDate).toLocaleDateString("en-IN")} · by{" "}
              {e.submittedBy.name ?? e.submittedBy.email}
              {e.receipts.length > 0 && ` · ${e.receipts.length} receipt(s)`}
            </p>
            <span className="mt-2 flex items-center gap-2">
              <StatusBadge status={e.status} />
              {e.approvedAmountPaise != null && (
                <span className="text-xs text-slate-400">
                  approved {formatINR(e.approvedAmountPaise)}
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
