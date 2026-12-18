import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Landmark, TriangleAlert } from "lucide-react";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { BankImportForm, IgnoreBankRow } from "@/components/budget-bank-forms";
import { StatusBadge } from "@/components/status-badge";
import { listBankTransactions } from "@/server/budgets-bank";
import { listFinancialAccounts } from "@/server/accounting";

export const dynamic = "force-dynamic";

const emptyState =
  "rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-4 py-8 text-center text-sm text-slate-400";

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

  const matched = transactions.filter((t) => t.status === "MATCHED").length;
  const unmatched = transactions.filter((t) => t.status === "UNMATCHED").length;
  const ignored = transactions.filter((t) => t.status === "IGNORED").length;

  const stats = [
    {
      label: "Imported rows",
      value: String(transactions.length),
      detail:
        transactions.length === 0
          ? "No statements imported yet"
          : `from ${accounts.length} ${accounts.length === 1 ? "account" : "accounts"}`,
      icon: Landmark,
      tone: "bg-sky-100 text-sky-700",
    },
    {
      label: "Matched to ledger",
      value: String(matched),
      detail: matched === 0 ? "Nothing matched yet" : "reconciled with journal entries",
      icon: CheckCircle2,
      tone: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Still unmatched",
      value: String(unmatched),
      detail:
        unmatched === 0
          ? ignored > 0
            ? `All clear · ${ignored} ignored`
            : "All clear"
          : "run auto-match, or ignore rows that don't belong",
      icon: TriangleAlert,
      tone: unmatched === 0 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700",
    },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight">Bank reconciliation</h1>
      <p className="mt-1 text-slate-300">
        Import a statement CSV, then auto-match rows to ledger entries.
        Re-importing the same statement is safe — duplicates are skipped.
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
        <h2 className="font-semibold">Import statement</h2>
        <p className="mb-4 mt-1 text-sm text-slate-400">
          Choose the account the statement belongs to, then pick the CSV file
          your bank exported.
        </p>
        {accounts.length === 0 ? (
          <p className={emptyState}>
            No bank account to import into yet.{" "}
            <Link
              href={`/dashboard/${workspaceId}/accounts`}
              className="font-medium text-emerald-700 underline"
            >
              Create one under Accounts &amp; ledger
            </Link>{" "}
            first.
          </p>
        ) : (
          <BankImportForm workspaceId={workspaceId} accounts={accounts} />
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Statement rows</h2>
          <p className="text-sm text-slate-400">
            {matched} matched · {unmatched} unmatched
            {ignored > 0 ? ` · ${ignored} ignored` : ""}
          </p>
        </div>
        {transactions.length === 0 ? (
          <p className={`mt-4 ${emptyState}`}>
            No bank transactions imported yet. Import a statement CSV above and
            its rows will appear here for matching.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10">
            {transactions.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.description}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {t.transactionDate.toISOString().slice(0, 10)} ·{" "}
                    {t.financialAccount.name}
                    {t.reference && ` · ref ${t.reference}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <StatusBadge status={t.status} />
                  <p
                    className={
                      t.amountPaise < 0
                        ? "w-28 text-right font-semibold text-red-600"
                        : "w-28 text-right font-semibold text-emerald-700"
                    }
                  >
                    {formatINR(t.amountPaise)}
                  </p>
                  {t.status === "UNMATCHED" && (
                    <IgnoreBankRow workspaceId={workspaceId} transactionId={t.id} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
