import { notFound, redirect } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Scale,
  Wallet,
} from "lucide-react";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { can } from "@/lib/permissions";
import { HttpError, requireWorkspaceMember } from "@/server/workspaces";
import {
  listFinancialAccounts,
  listJournalEntries,
  trialBalance,
} from "@/server/accounting";
import {
  AccountTransactionForm,
  CreateAccountForm,
  ReverseEntryButton,
} from "@/components/account-forms";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

const emptyState =
  "rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-4 py-8 text-center text-sm text-slate-400";

const ACCOUNT_ICONS: Record<string, typeof Landmark> = {
  BANK: Landmark,
  CASH: Banknote,
  WALLET: Wallet,
  CARD: CreditCard,
};

export default async function AccountsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;

  let member;
  try {
    member = await requireWorkspaceMember(session.user.id, workspaceId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }
  const canManage = can(member.role, "account:manage");

  const [accounts, tb, journal] = await Promise.all([
    listFinancialAccounts(session.user.id, workspaceId),
    trialBalance(session.user.id, workspaceId),
    listJournalEntries(session.user.id, workspaceId),
  ]);

  const totalBalancePaise = accounts.reduce(
    (sum, a) => sum + a.balancePaise,
    0,
  );

  const stats = [
    {
      label: "Total balance",
      value: formatINR(totalBalancePaise),
      detail:
        accounts.length === 0
          ? "No accounts yet"
          : `across ${accounts.length} ${accounts.length === 1 ? "account" : "accounts"}`,
      icon: Wallet,
      tone: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Trial balance",
      value: tb.balanced ? "Balanced" : "Not balanced",
      detail: tb.balanced
        ? "Debits equal credits"
        : "Debits and credits differ — check the ledger below",
      icon: tb.balanced ? CheckCircle2 : AlertTriangle,
      tone: tb.balanced
        ? "bg-emerald-100 text-emerald-700"
        : "bg-red-100 text-red-700",
    },
    {
      label: "Journal entries",
      value: String(journal.length),
      detail:
        journal.length === 0
          ? "Nothing posted yet"
          : "most recent entries, newest first",
      icon: Scale,
      tone: "bg-sky-100 text-sky-700",
    },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight">Accounts &amp; ledger</h1>
      <p className="mt-1 text-slate-300">
        Double-entry books: every entry balances, posted entries are immutable,
        corrections are reversals. Balances are derived from journal lines.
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
        <h2 className="font-semibold">Financial accounts</h2>
        {accounts.length === 0 ? (
          <p className={`mt-4 ${emptyState}`}>
            No accounts yet.
            {canManage
              ? " Add your bank, cash or wallet account below to start tracking balances."
              : ""}
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((a) => {
              const Icon = ACCOUNT_ICONS[a.type] ?? Wallet;
              return (
                <article
                  key={a.id}
                  className="rounded-xl border border-white/10 bg-white/[0.04]/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex rounded-lg bg-emerald-100 p-1.5 text-emerald-700">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium text-slate-300">
                      {a.type.charAt(0) + a.type.slice(1).toLowerCase()}
                    </span>
                  </div>
                  <p className="mt-3 truncate font-medium">{a.name}</p>
                  <p className="mt-1 text-xl font-bold">
                    {formatINR(a.balancePaise)}
                  </p>
                  <p className="text-xs text-slate-400">Current balance</p>
                </article>
              );
            })}
          </div>
        )}

        {canManage && (
          <div className="mt-6 space-y-6 border-t border-slate-100 pt-6">
            <div>
              <h3 className="mb-3 text-sm font-semibold">Add an account</h3>
              <CreateAccountForm workspaceId={workspaceId} />
            </div>
            {accounts.length > 0 && (
              <div>
                <h3 className="mb-3 text-sm font-semibold">
                  Record income, expense or a transfer
                </h3>
                <AccountTransactionForm
                  workspaceId={workspaceId}
                  accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Trial balance</h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              tb.balanced
                ? "bg-emerald-100 text-emerald-800"
                : "bg-red-100 text-red-800"
            }`}
          >
            {tb.balanced ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {tb.balanced ? "Balanced" : "Not balanced"}
          </span>
        </div>
        <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.04] text-left">
              <tr>
                <th className="p-3 font-semibold text-slate-300">Ledger account</th>
                <th className="p-3 font-semibold text-slate-300">Type</th>
                <th className="p-3 text-right font-semibold text-slate-300">Balance</th>
              </tr>
            </thead>
            <tbody>
              {tb.rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="p-3">
                    <span className="text-slate-400">{r.code}</span> · {r.name}
                  </td>
                  <td className="p-3">
                    <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-xs font-medium text-slate-300">
                      {r.type.charAt(0) + r.type.slice(1).toLowerCase()}
                    </span>
                  </td>
                  <td className="p-3 text-right font-medium">
                    {formatINR(r.balancePaise)}
                  </td>
                </tr>
              ))}
              {tb.rows.length === 0 && (
                <tr>
                  <td className="p-6 text-center text-slate-400" colSpan={3}>
                    No journal entries yet — balances will appear here once
                    money moves.
                  </td>
                </tr>
              )}
            </tbody>
            {tb.rows.length > 0 && (
              <tfoot className="border-t border-white/10 bg-white/[0.04] text-sm">
                <tr>
                  <td className="p-3 font-semibold" colSpan={2}>
                    Total debits / credits
                  </td>
                  <td className="p-3 text-right font-semibold">
                    {formatINR(tb.totalDebits)} / {formatINR(tb.totalCredits)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <h2 className="font-semibold">Journal entries</h2>
        {journal.length === 0 ? (
          <p className={`mt-4 ${emptyState}`}>
            No journal entries yet. Recording income, an expense or a transfer
            above posts the first one.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10">
            {journal.map((entry) => (
              <li key={entry.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 font-medium">
                    {entry.description}
                    <span className="ml-2 text-sm font-normal text-slate-400">
                      {entry.entryDate.toISOString().slice(0, 10)}
                    </span>
                  </p>
                  <span className="flex items-center gap-2">
                    <StatusBadge status={entry.status} />
                    {canManage && entry.status === "POSTED" && (
                      <ReverseEntryButton
                        workspaceId={workspaceId}
                        entryId={entry.id}
                      />
                    )}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-sm text-slate-200">
                  {entry.lines.map((l) => (
                    <li
                      key={l.id}
                      className="flex items-baseline justify-between gap-4"
                    >
                      <span className={l.debitPaise > 0 ? "" : "pl-6 text-slate-300"}>
                        <span className="mr-2 inline-block w-6 text-xs font-semibold uppercase text-slate-400">
                          {l.debitPaise > 0 ? "Dr" : "Cr"}
                        </span>
                        {l.ledgerAccount.name}
                      </span>
                      <span className="font-medium">
                        {formatINR(
                          l.debitPaise > 0 ? l.debitPaise : l.creditPaise,
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
