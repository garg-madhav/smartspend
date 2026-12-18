import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { can } from "@/lib/permissions";
import { HttpError, requireWorkspaceMember } from "@/server/workspaces";
import { listCashAdvances, listReimbursements } from "@/server/finance";
import {
  ConfirmSettlementButtons,
  CreateAdvanceForm,
  PayReimbursementForm,
  ReturnCashForm,
} from "@/components/finance-forms";

export const dynamic = "force-dynamic";

export default async function FinancePage({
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

  const [reimbursements, advances, members] = await Promise.all([
    listReimbursements(session.user.id, workspaceId),
    listCashAdvances(session.user.id, workspaceId),
    db.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  const canPay = can(member.role, "reimbursement:pay");

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold">Reimbursements & cash advances</h1>

      <h2 className="mt-8 font-semibold">Reimbursements owed</h2>
      <div className="mt-3 space-y-3">
        {reimbursements.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-slate-600">
            None yet. Approve an expense, then generate its reimbursement from the expense page.
          </p>
        )}
        {reimbursements.map((r) => (
          <article key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">
                {r.beneficiary.name ?? r.beneficiary.email} — {r.expense.merchant ?? r.expense.description}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                {r.status.replaceAll("_", " ")}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Due {formatINR(r.amountPaise)} · paid {formatINR(r.paidPaise)} · remaining{" "}
              {formatINR(r.remainingPaise)}
            </p>
            {canPay && r.remainingPaise > 0 && (
              <div className="mt-3">
                <PayReimbursementForm
                  workspaceId={workspaceId}
                  reimbursementId={r.id}
                  remainingRupees={(r.remainingPaise / 100).toFixed(2)}
                />
              </div>
            )}
          </article>
        ))}
      </div>

      <h2 className="mt-10 font-semibold">Cash advances</h2>
      {canPay && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <CreateAdvanceForm
            workspaceId={workspaceId}
            members={members.map((m) => ({
              userId: m.userId,
              label: m.user.name ?? m.user.email,
            }))}
          />
        </div>
      )}
      <div className="mt-3 space-y-3">
        {advances.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-slate-600">No cash advances yet.</p>
        )}
        {advances.map((a) => (
          <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">
                {formatINR(a.amountPaise)} to {a.receivedBy.name ?? a.receivedBy.email}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{a.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {a.purpose} · given by {a.givenBy.name ?? a.givenBy.email} · remaining to account
              for: <strong>{formatINR(a.remainingPaise)}</strong>
            </p>
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              {a.settlements.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2">
                  {s.type.replaceAll("_", " ")} {formatINR(s.amountPaise)} ·{" "}
                  {s.status.replaceAll("_", " ")}
                  {s.note && ` · ${s.note}`}
                  {canPay && s.status === "PENDING_CONFIRMATION" && (
                    <ConfirmSettlementButtons workspaceId={workspaceId} settlementId={s.id} />
                  )}
                </li>
              ))}
            </ul>
            {a.status === "OPEN" && (
              <div className="mt-3">
                <ReturnCashForm workspaceId={workspaceId} advanceId={a.id} />
                <p className="mt-1 text-xs text-slate-500">
                  Cash returns need confirmation by finance/treasurer — the person returning
                  cash cannot confirm it themselves.
                </p>
              </div>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}
