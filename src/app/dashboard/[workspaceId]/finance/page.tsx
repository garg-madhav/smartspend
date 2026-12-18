import { notFound, redirect } from "next/navigation";
import { BadgeCheck, HandCoins, Wallet } from "lucide-react";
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
import { StatusBadge } from "@/components/status-badge";
import { UpiIdForm } from "@/components/phase12-forms";
import { upiPayLink } from "@/lib/phase12";

export const dynamic = "force-dynamic";

const emptyState =
  "rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-4 py-8 text-center text-sm text-slate-400";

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

  const me = await db.user.findUnique({ where: { id: session.user.id }, select: { upiId: true } });
  const [reimbursements, advances, members] = await Promise.all([
    listReimbursements(session.user.id, workspaceId),
    listCashAdvances(session.user.id, workspaceId),
    db.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  const canPay = can(member.role, "reimbursement:pay");

  const owedPaise = reimbursements.reduce(
    (sum, r) => sum + Math.max(0, r.remainingPaise),
    0,
  );
  const unpaidCount = reimbursements.filter((r) => r.remainingPaise > 0).length;
  const openAdvances = advances.filter((a) => a.status === "OPEN");
  const openAdvancePaise = openAdvances.reduce(
    (sum, a) => sum + Math.max(0, a.remainingPaise),
    0,
  );
  const pendingConfirmations = advances.reduce(
    (sum, a) =>
      sum + a.settlements.filter((s) => s.status === "PENDING_CONFIRMATION").length,
    0,
  );

  const stats = [
    {
      label: "Reimbursements owed",
      value: formatINR(owedPaise),
      detail:
        unpaidCount === 0
          ? "Nothing outstanding"
          : `across ${unpaidCount} unpaid ${unpaidCount === 1 ? "claim" : "claims"}`,
      icon: HandCoins,
      tone: "bg-sky-100 text-sky-700",
    },
    {
      label: "Open advances remaining",
      value: formatINR(openAdvancePaise),
      detail:
        openAdvances.length === 0
          ? "No cash out with members"
          : `still to account for in ${openAdvances.length} open ${openAdvances.length === 1 ? "advance" : "advances"}`,
      icon: Wallet,
      tone: "bg-amber-100 text-amber-700",
    },
    {
      label: "Awaiting confirmation",
      value: String(pendingConfirmations),
      detail:
        pendingConfirmations === 0
          ? "No cash returns to confirm"
          : "cash returns need finance to confirm receipt",
      icon: BadgeCheck,
      tone: "bg-emerald-100 text-emerald-700",
    },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-bold tracking-tight">
        Reimbursements &amp; cash advances
      </h1>
      <p className="mt-1 text-slate-300">
        What the workspace owes members, and cash handed out that still has to be
        accounted for.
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

      <section className="mt-8 rounded-2xl border border-fuchsia-400/20 bg-gradient-to-br from-fuchsia-500/10 to-white/[0.04] p-5 backdrop-blur">
        <h2 className="font-semibold">📱 Get reimbursed by UPI</h2>
        <p className="mb-3 mt-1 text-sm text-slate-300">Save your UPI ID once — then anyone who owes you can pay in one tap from this page.</p>
        <UpiIdForm current={me?.upiId ?? null} />
      </section>
      <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Reimbursements owed</h2>
          <p className="text-sm text-slate-400">
            {formatINR(owedPaise)} outstanding
          </p>
        </div>
        {reimbursements.length === 0 ? (
          <p className={`mt-4 ${emptyState}`}>
            None yet. Approve an expense, then generate its reimbursement from
            the expense page.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10">
            {reimbursements.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 font-medium">
                    {r.beneficiary.name ?? r.beneficiary.email}
                    <span className="font-normal text-slate-400">
                      {" "}
                      — {r.expense.merchant ?? r.expense.description}
                    </span>
                  </p>
                  <StatusBadge status={r.status} />
                </div>
                <dl className="mt-3 grid max-w-md grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Due</dt>
                    <dd className="mt-0.5 font-semibold">{formatINR(r.amountPaise)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Paid</dt>
                    <dd className="mt-0.5 font-semibold text-emerald-700">{formatINR(r.paidPaise)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Remaining</dt>
                    <dd className="mt-0.5 font-semibold">{formatINR(r.remainingPaise)}</dd>
                  </div>
                </dl>
                {r.remainingPaise > 0 && r.beneficiary.upiId && (
                  <a href={upiPayLink(r.beneficiary.upiId, r.beneficiary.name ?? r.beneficiary.email, r.remainingPaise, `SmartSpend reimbursement: ${r.expense.merchant ?? r.expense.description}`)}
                    className="mt-3 inline-flex rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 px-4 py-2.5 font-bold text-white shadow-lg shadow-fuchsia-900/40 active:scale-95">
                    📱 Pay {formatINR(r.remainingPaise)} by UPI
                  </a>
                )}
                {canPay && r.remainingPaise > 0 && (
                  <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
                    <PayReimbursementForm
                      workspaceId={workspaceId}
                      reimbursementId={r.id}
                      remainingRupees={(r.remainingPaise / 100).toFixed(2)}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Cash advances</h2>
          <p className="text-sm text-slate-400">
            {formatINR(openAdvancePaise)} still to account for
          </p>
        </div>

        {canPay && (
          <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
            <h3 className="mb-3 text-sm font-semibold">Give a cash advance</h3>
            <CreateAdvanceForm
              workspaceId={workspaceId}
              members={members.map((m) => ({
                userId: m.userId,
                label: m.user.name ?? m.user.email,
              }))}
            />
          </div>
        )}

        {advances.length === 0 ? (
          <p className={`mt-4 ${emptyState}`}>
            No cash advances yet.
            {canPay ? " Give one above when a member needs cash up front." : ""}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-white/10">
            {advances.map((a) => (
              <li key={a.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {formatINR(a.amountPaise)}{" "}
                    <span className="font-normal text-slate-400">
                      to {a.receivedBy.name ?? a.receivedBy.email}
                    </span>
                  </p>
                  <StatusBadge status={a.status} />
                </div>
                <p className="mt-1 text-sm text-slate-300">
                  {a.purpose} · given by {a.givenBy.name ?? a.givenBy.email} ·
                  remaining to account for:{" "}
                  <strong className="text-slate-50">
                    {formatINR(a.remainingPaise)}
                  </strong>
                </p>
                {a.settlements.length > 0 && (
                  <ul className="mt-3 space-y-2 text-sm text-slate-200">
                    {a.settlements.map((s) => (
                      <li
                        key={s.id}
                        className="flex flex-wrap items-center gap-x-2 gap-y-1.5"
                      >
                        <span className="font-medium">
                          {s.type.replaceAll("_", " ")}
                        </span>
                        <span>{formatINR(s.amountPaise)}</span>
                        <StatusBadge status={s.status} />
                        {s.note && <span className="text-slate-400">· {s.note}</span>}
                        {canPay && s.status === "PENDING_CONFIRMATION" && (
                          <ConfirmSettlementButtons
                            workspaceId={workspaceId}
                            settlementId={s.id}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {a.status === "OPEN" && (
                  <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
                    <ReturnCashForm workspaceId={workspaceId} advanceId={a.id} />
                    <p className="mt-2 text-xs text-slate-400">
                      Cash returns need confirmation by finance/treasurer — the
                      person returning cash cannot confirm it themselves.
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
