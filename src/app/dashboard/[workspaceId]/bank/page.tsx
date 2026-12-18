import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { BankImportForm, IgnoreBankRow } from "@/components/budget-bank-forms";
import { listBankTransactions } from "@/server/budgets-bank";
import { listFinancialAccounts } from "@/server/accounting";

export default async function BankPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const [transactions, accounts] = await Promise.all([
    listBankTransactions(session.user.id, workspaceId),
    listFinancialAccounts(session.user.id, workspaceId),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link href={`/dashboard/${workspaceId}`} className="text-sm text-emerald-700">
        ← Workspace
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Bank reconciliation</h1>
      <p className="mt-1 text-sm text-slate-600">
        Import a statement CSV, then auto-match rows to ledger entries.
        Re-importing the same statement is safe — duplicates are skipped.
      </p>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold">Import statement</h2>
        {accounts.length === 0 ? (
          <p className="text-sm text-slate-500">
            Create a bank account first under Accounts &amp; ledger.
          </p>
        ) : (
          <BankImportForm workspaceId={workspaceId} accounts={accounts} />
        )}
      </section>

      <div className="mt-6 space-y-2">
        {transactions.length === 0 && (
          <p className="text-slate-500">No bank transactions imported yet.</p>
        )}
        {transactions.map((t) => (
          <article
            key={t.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div>
              <p className="font-medium">{t.description}</p>
              <p className="text-xs text-slate-500">
                {t.transactionDate.toISOString().slice(0, 10)} · {t.financialAccount.name}
                {t.reference && ` · ${t.reference}`} · {t.status}
              </p>
            </div>
            <div className="text-right">
              <p className={t.amountPaise < 0 ? "font-semibold text-red-600" : "font-semibold text-emerald-700"}>
                {formatINR(t.amountPaise)}
              </p>
              {t.status === "UNMATCHED" && (
                <IgnoreBankRow workspaceId={workspaceId} transactionId={t.id} />
              )}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
