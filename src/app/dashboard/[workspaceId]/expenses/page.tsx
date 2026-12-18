import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { HttpError } from "@/server/workspaces";
import { listExpenses } from "@/server/expenses";
import { OfflineQueue } from "@/components/offline-queue";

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
          <p className="rounded-xl bg-white p-4 text-slate-600">No expenses yet.</p>
        )}
        {expenses.map((e) => (
          <Link key={e.id} href={`/dashboard/${workspaceId}/expenses/${e.id}`} className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">{e.merchant ?? e.description}</span>
              <span className="font-semibold">{formatINR(e.claimedAmountPaise)}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {e.description} · {e.category?.name ?? "Uncategorised"} ·{" "}
              {new Date(e.expenseDate).toLocaleDateString("en-IN")} · by{" "}
              {e.submittedBy.name ?? e.submittedBy.email}
              {e.receipts.length > 0 && ` · ${e.receipts.length} receipt(s)`}
            </p>
            <span className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              {e.status.replaceAll("_", " ")}
              {e.approvedAmountPaise != null &&
                ` · approved ${formatINR(e.approvedAmountPaise)}`}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
