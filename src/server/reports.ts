import { db } from "@/lib/db";
import { categoryShares, monthlyTotals, toCsv } from "@/lib/reports";
import { requireWorkspaceMember } from "./workspaces";

export async function getWorkspaceReport(actorId: string, workspaceId: string) {
  await requireWorkspaceMember(actorId, workspaceId);

  const [
    expenses,
    reimbursements,
    advances,
    openFlags,
    unmatchedBank,
    ledgerAccounts,
  ] = await Promise.all([
    db.expense.findMany({
      where: { workspaceId },
      include: {
        category: true,
        submittedBy: { select: { name: true, email: true } },
      },
    }),
    db.reimbursement.findMany({
      where: { workspaceId },
      include: { payments: true },
    }),
    db.cashAdvance.findMany({
      where: { workspaceId, status: "OPEN" },
      include: { settlements: true },
    }),
    db.verificationFlag.count({ where: { workspaceId, status: "OPEN" } }),
    db.bankTransaction.count({ where: { workspaceId, status: "UNMATCHED" } }),
    db.ledgerAccount.findMany({
      where: { workspaceId },
      include: { journalLines: true },
    }),
  ]);

  const approved = expenses.filter(
    (e) => e.status === "APPROVED" || e.status === "PARTIALLY_APPROVED",
  );
  const claimedPaise = expenses.reduce((s, e) => s + e.claimedAmountPaise, 0);
  const approvedPaise = approved.reduce(
    (s, e) => s + (e.approvedAmountPaise ?? 0),
    0,
  );
  const reimbursementOutstandingPaise = reimbursements.reduce(
    (s, r) =>
      s + (r.amountPaise - r.payments.reduce((p, x) => p + x.amountPaise, 0)),
    0,
  );
  const advancesOutstandingPaise = advances.reduce(
    (s, a) =>
      s +
      (a.amountPaise -
        a.settlements
          .filter((x) => x.status === "CONFIRMED")
          .reduce((p, x) => p + x.amountPaise, 0)),
    0,
  );

  const ledgerTotal = (type: string) =>
    ledgerAccounts
      .filter((a) => a.type === type)
      .reduce((sum, account) => {
        const debit = account.journalLines.reduce((s, l) => s + l.debitPaise, 0);
        const credit = account.journalLines.reduce((s, l) => s + l.creditPaise, 0);
        return sum + (type === "INCOME" ? credit - debit : debit - credit);
      }, 0);

  const bySubmitter = new Map<string, number>();
  for (const e of approved) {
    const label = e.submittedBy.name ?? e.submittedBy.email;
    bySubmitter.set(label, (bySubmitter.get(label) ?? 0) + (e.approvedAmountPaise ?? 0));
  }

  return {
    totals: {
      expenseCount: expenses.length,
      pendingCount: expenses.filter((e) => e.status === "PENDING").length,
      claimedPaise,
      approvedPaise,
      approvalRatePercent:
        claimedPaise > 0 ? Math.round((approvedPaise / claimedPaise) * 100) : 0,
      reimbursementOutstandingPaise,
      advancesOutstandingPaise,
      incomePaise: ledgerTotal("INCOME"),
      ledgerExpensePaise: ledgerTotal("EXPENSE"),
      openFlags,
      unmatchedBank,
    },
    monthly: monthlyTotals(
      approved.map((e) => ({
        date: e.expenseDate,
        amountPaise: e.approvedAmountPaise ?? 0,
      })),
    ),
    categories: categoryShares(
      approved.map((e) => ({
        category: e.category?.name ?? "Uncategorised",
        amountPaise: e.approvedAmountPaise ?? 0,
      })),
    ),
    topSubmitters: [...bySubmitter.entries()]
      .map(([name, totalPaise]) => ({ name, totalPaise }))
      .sort((a, b) => b.totalPaise - a.totalPaise)
      .slice(0, 5),
  };
}

export async function exportExpensesCsv(actorId: string, workspaceId: string) {
  await requireWorkspaceMember(actorId, workspaceId);
  const expenses = await db.expense.findMany({
    where: { workspaceId },
    include: {
      category: true,
      submittedBy: { select: { name: true, email: true } },
    },
    orderBy: { expenseDate: "asc" },
  });
  return toCsv(
    [
      "Date",
      "Merchant",
      "Description",
      "Category",
      "Submitted by",
      "Status",
      "Claimed (INR)",
      "Approved (INR)",
      "Journey from",
      "Journey to",
    ],
    expenses.map((e) => [
      e.expenseDate.toISOString().slice(0, 10),
      e.merchant ?? "",
      e.description,
      e.category?.name ?? "",
      e.submittedBy.name ?? e.submittedBy.email,
      e.status,
      (e.claimedAmountPaise / 100).toFixed(2),
      e.approvedAmountPaise != null ? (e.approvedAmountPaise / 100).toFixed(2) : "",
      e.journeyFrom ?? "",
      e.journeyTo ?? "",
    ]),
  );
}
