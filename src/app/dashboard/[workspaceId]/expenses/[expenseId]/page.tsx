import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { formatINR, reimbursementDuePaise } from "@/lib/money";
import { personallyPaidPaise } from "@/lib/payments";
import { can } from "@/lib/permissions";
import { HttpError } from "@/server/workspaces";
import { getExpenseDetail } from "@/server/approvals";
import { ApprovalForm, CommentForm, PaymentForm } from "@/components/expense-actions";
import { GenerateReimbursementsButton } from "@/components/finance-forms";
import { VerificationActions } from "@/components/verification-actions";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; expenseId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId, expenseId } = await params;

  let detail;
  try {
    detail = await getExpenseDetail(session.user.id, workspaceId, expenseId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }
  const { member, expense } = detail;
  const members = await db.workspaceMember.findMany({
    where: { workspaceId },
    include: { user: { select: { name: true, email: true } } },
  });

  const allocatedPaise = expense.allocations.reduce((s, a) => s + a.amountPaise, 0);
  const submitterPaidPaise = personallyPaidPaise(
    expense.allocations.map((a) => ({
      source: a.payment.source,
      payerUserId: a.payment.payerUserId,
      amountPaise: a.amountPaise,
    })),
    expense.submittedById,
  );
  const duePaise =
    expense.approvedAmountPaise != null
      ? reimbursementDuePaise({
          approvedPaise: expense.approvedAmountPaise,
          personallyPaidPaise: submitterPaidPaise,
          alreadyReimbursedPaise: 0, // Phase 4 tracks actual reimbursement payments
        })
      : null;

  const canApprove =
    expense.status === "PENDING" &&
    can(member.role, "expense:approve") &&
    (expense.submittedById !== session.user.id || member.role === "OWNER");

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold">{expense.merchant ?? expense.description}</h1>
      <p className="mt-1 text-slate-600">
        {expense.description} · {expense.category?.name ?? "Uncategorised"} ·{" "}
        {new Date(expense.expenseDate).toLocaleDateString("en-IN")} · by{" "}
        {expense.submittedBy.name ?? expense.submittedBy.email}
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Claimed</p>
          <p className="text-lg font-semibold">{formatINR(expense.claimedAmountPaise)}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Approved</p>
          <p className="text-lg font-semibold">
            {expense.approvedAmountPaise != null
              ? formatINR(expense.approvedAmountPaise)
              : "Pending"}
          </p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Status</p>
          <p className="text-lg font-semibold">{expense.status.replaceAll("_", " ")}</p>
        </div>
      </div>
      {duePaise != null && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm">
          Reimbursement due to submitter: <strong>{formatINR(duePaise)}</strong>{" "}
          {can(member.role, "reimbursement:pay") && duePaise > 0 && (
            <GenerateReimbursementsButton workspaceId={workspaceId} expenseId={expenseId} />
          )}
        </p>
      )}

      {canApprove && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Approve or reject</h2>
          <div className="mt-3">
            <ApprovalForm
              workspaceId={workspaceId}
              expenseId={expenseId}
              claimedRupees={(expense.claimedAmountPaise / 100).toFixed(2)}
              version={expense.version}
            />
          </div>
        </section>
      )}

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold">
          How it was paid ({formatINR(allocatedPaise)} of {formatINR(expense.claimedAmountPaise)}{" "}
          allocated)
        </h2>
        <ul className="mt-3 space-y-1 text-sm text-slate-700">
          {expense.allocations.map((a) => (
            <li key={a.id}>
              {formatINR(a.amountPaise)} · {a.payment.method.replaceAll("_", " ")} ·{" "}
              {a.payment.source === "PERSONAL"
                ? `paid personally by ${a.payment.payer?.name ?? a.payment.payer?.email}`
                : "workspace funds"}
              {a.payment.reference && ` · ref ${a.payment.reference}`}
            </li>
          ))}
          {expense.allocations.length === 0 && <li>No payments recorded yet.</li>}
        </ul>
        {allocatedPaise < expense.claimedAmountPaise && (
          <div className="mt-4">
            <PaymentForm workspaceId={workspaceId} expenseId={expenseId} />
          </div>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold">Cash verification</h2>
        {(expense.journeyFrom || expense.journeyTo) && (
          <p className="mt-1 text-sm text-slate-600">
            Journey: {expense.journeyFrom} → {expense.journeyTo}
            {expense.distanceMeters && ` · ${(expense.distanceMeters / 1000).toFixed(1)} km`}
            {expense.estimatedFarePaise != null &&
              ` · estimated fare ${formatINR(expense.estimatedFarePaise)}`}
          </p>
        )}
        {expense.verificationFlags.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm">
            {expense.verificationFlags.map((f) => (
              <li key={f.id} className="rounded-lg bg-amber-50 px-3 py-2">
                ⚠️ {f.type.replaceAll("_", " ")} (severity {f.severity}) — review, not an
                accusation
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No verification flags. Run checks after recording a cash payment.</p>
        )}
        {expense.witnesses.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-slate-700">
            {expense.witnesses.map((w) => (
              <li key={w.id}>
                Witness {w.witness.name ?? w.witness.email}: {w.status}
              </li>
            ))}
          </ul>
        )}
        {expense.vendorConfirmations.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {expense.vendorConfirmations.map((v) => (
              <li key={v.id}>
                Vendor confirmation: {v.status}
                {v.confirmedAmountPaise != null &&
                  ` · received ${formatINR(v.confirmedAmountPaise)}`}
                {v.vendorName && ` · ${v.vendorName}`}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <VerificationActions
            workspaceId={workspaceId}
            expenseId={expenseId}
            members={members
              .filter((m) => m.userId !== expense.submittedById)
              .map((m) => ({ userId: m.userId, label: m.user.name ?? m.user.email }))}
            isWitness={expense.witnesses.some(
              (w) => w.witnessUserId === session.user.id && w.status === "PENDING",
            )}
          />
        </div>
      </section>

      {expense.approvalHistory.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold">Approval history</h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {expense.approvalHistory.map((h) => (
              <li key={h.id}>
                {h.action.replaceAll("_", " ")}
                {h.approvedAmountPaise != null && ` · ${formatINR(h.approvedAmountPaise)}`} by{" "}
                {h.actor.name ?? h.actor.email}
                {h.note && ` — “${h.note}”`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-semibold">Comments</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {expense.comments.map((c) => (
            <li key={c.id} className="rounded-lg bg-white p-3 shadow-sm">
              <span className="font-medium">{c.author.name ?? c.author.email}</span>
              <span className="block text-slate-700">{c.body}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <CommentForm workspaceId={workspaceId} expenseId={expenseId} />
        </div>
      </section>
    </main>
  );
}
