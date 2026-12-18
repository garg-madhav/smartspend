import { notFound, redirect } from "next/navigation";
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

export const dynamic = "force-dynamic";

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

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold">Accounts & ledger</h1>
      <p className="mt-1 text-slate-600">
        Double-entry books: every entry balances, posted entries are immutable,
        corrections are reversals. Balances are derived from journal lines.
      </p>

      <h2 className="mt-8 font-semibold">Financial accounts</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {accounts.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-slate-600">No accounts yet.</p>
        )}
        {accounts.map((a) => (
          <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="font-medium">{a.name}</p>
            <p className="text-sm text-slate-500">{a.type}</p>
            <p className="mt-2 text-lg font-semibold">{formatINR(a.balancePaise)}</p>
          </article>
        ))}
      </div>
      {canManage && (
        <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <CreateAccountForm workspaceId={workspaceId} />
          <AccountTransactionForm
            workspaceId={workspaceId}
            accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
          />
        </div>
      )}

      <h2 className="mt-10 font-semibold">
        Trial balance {tb.balanced ? "✅ balanced" : "⚠️ NOT balanced"}
      </h2>
      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="p-3">Account</th>
              <th className="p-3">Type</th>
              <th className="p-3 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {tb.rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="p-3">{r.code} · {r.name}</td>
                <td className="p-3">{r.type}</td>
                <td className="p-3 text-right">{formatINR(r.balancePaise)}</td>
              </tr>
            ))}
            {tb.rows.length === 0 && (
              <tr><td className="p-3 text-slate-500" colSpan={3}>No journal entries yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 font-semibold">Journal entries</h2>
      <div className="mt-3 space-y-3">
        {journal.map((entry) => (
          <article key={entry.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">{entry.description}</span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{entry.status}</span>
                {canManage && entry.status === "POSTED" && (
                  <ReverseEntryButton workspaceId={workspaceId} entryId={entry.id} />
                )}
              </span>
            </div>
            <ul className="mt-2 text-sm text-slate-700">
              {entry.lines.map((l) => (
                <li key={l.id}>
                  {l.debitPaise > 0
                    ? `Dr ${l.ledgerAccount.name} ${formatINR(l.debitPaise)}`
                    : `Cr ${l.ledgerAccount.name} ${formatINR(l.creditPaise)}`}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}
