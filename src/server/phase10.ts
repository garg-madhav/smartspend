import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { equalShares, isOverPolicyLimit, nextRunDate, settleUpBalances } from "@/lib/phase10";
import { HttpError, requireWorkspaceMember } from "./workspaces";
import { pythonPost } from "./python-api";

/**
 * Split an expense equally among chosen members ("who owes whom").
 * Shares are based on the approved amount once approved, else claimed.
 * Splits never affect approval or reimbursement.
 */
export async function splitExpense(
  userId: string,
  workspaceId: string,
  expenseId: string,
  memberUserIds: string[],
) {
  await requireWorkspaceMember(userId, workspaceId, "expense:create");
  const expense = await db.expense.findFirst({ where: { id: expenseId, workspaceId } });
  if (!expense) throw new HttpError(404, "Expense not found");
  const unique = [...new Set(memberUserIds)];
  if (unique.length === 0) throw new HttpError(400, "Choose at least one member");
  const members = await db.workspaceMember.findMany({
    where: { workspaceId, userId: { in: unique } },
  });
  if (members.length !== unique.length) {
    throw new HttpError(400, "Every split member must belong to this workspace");
  }
  const total = expense.approvedAmountPaise ?? expense.claimedAmountPaise;
  const fromPython = await pythonPost<{ shares_paise: number[] }>("/splits/equal-shares", {
    total_paise: total, member_count: unique.length,
  });
  const shares = fromPython?.shares_paise ?? equalShares(total, unique.length);
  await db.$transaction(async (tx) => {
    await tx.expenseSplit.deleteMany({ where: { expenseId, status: "OPEN" } });
    await tx.expenseSplit.createMany({
      data: unique.map((memberId, i) => ({
        workspaceId,
        expenseId,
        userId: memberId,
        sharePaise: shares[i],
        // The payer's own share needs no settlement.
        status: memberId === expense.submittedById ? "SETTLED" : "OPEN",
        settledAt: memberId === expense.submittedById ? new Date() : null,
      })),
    });
    await tx.auditLog.create({
      data: { workspaceId, actorId: userId, action: "expense.split", entityType: "Expense", entityId: expenseId, metadata: { members: unique.length, totalPaise: total } },
    });
  });
  return listSplits(userId, workspaceId, expenseId);
}

export async function listSplits(userId: string, workspaceId: string, expenseId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  return db.expenseSplit.findMany({
    where: { workspaceId, expenseId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function settleSplit(userId: string, workspaceId: string, splitId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const split = await db.expenseSplit.findFirst({
    where: { id: splitId, workspaceId },
    include: { expense: { select: { submittedById: true } } },
  });
  if (!split) throw new HttpError(404, "Split not found");
  if (split.userId !== userId && split.expense.submittedById !== userId) {
    throw new HttpError(403, "Only the member who owes, or who paid, can settle this share");
  }
  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/settle-split", {
    user_id: userId, workspace_id: workspaceId, split_id: splitId,
  });
  if (writtenByPython) return writtenByPython as never;
  return db.expenseSplit.update({
    where: { id: splitId },
    data: { status: "SETTLED", settledAt: new Date() },
  });
}

/** Workspace settle-up summary across all open splits. */
export async function settleUpSummary(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const splits = await db.expenseSplit.findMany({
    where: { workspaceId, status: "OPEN" },
    include: { expense: { select: { submittedById: true } } },
  });
  const rows = splits.map((s) => ({ payerId: s.expense.submittedById, userId: s.userId, sharePaise: s.sharePaise, status: s.status }));
  // Python backend is the source of truth when configured.
  const fromPython = await pythonPost<{ balances: { user_id: string; owed_to_them_paise: number; they_owe_paise: number; net_paise: number }[] }>(
    "/splits/settle-up",
    { splits: rows.map((r) => ({ payer_id: r.payerId, user_id: r.userId, share_paise: r.sharePaise, status: r.status })) },
  );
  const balances = fromPython
    ? fromPython.balances.map((b) => ({ userId: b.user_id, owedToThemPaise: b.owed_to_them_paise, theyOwePaise: b.they_owe_paise, netPaise: b.net_paise }))
    : settleUpBalances(rows);
  const users = await db.user.findMany({
    where: { id: { in: balances.map((b) => b.userId) } },
    select: { id: true, name: true, email: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  return balances.map((b) => ({ ...b, name: byId.get(b.userId)?.name ?? byId.get(b.userId)?.email ?? "Member" }));
}

export async function createRecurring(
  userId: string,
  workspaceId: string,
  input: { merchant?: string; description: string; categoryId?: string; amountPaise: number; frequency: "WEEKLY" | "MONTHLY" | "YEARLY"; nextRunOn: string },
) {
  await requireWorkspaceMember(userId, workspaceId, "expense:create");
  if (input.amountPaise <= 0) throw new HttpError(400, "Amount must be positive");
  return db.recurringExpense.create({
    data: {
      workspaceId,
      createdById: userId,
      merchant: input.merchant,
      description: input.description,
      categoryId: input.categoryId,
      amountPaise: input.amountPaise,
      frequency: input.frequency,
      nextRunOn: new Date(input.nextRunOn),
    },
  });
}

export async function listRecurring(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  return db.recurringExpense.findMany({
    where: { workspaceId },
    include: { category: { select: { name: true } } },
    orderBy: { nextRunOn: "asc" },
  });
}

/**
 * Create pending expenses for every due recurring item. Safe to call on
 * page load: each item advances its next run date in the same transaction,
 * so it can never double-create for one period.
 */
export async function runDueRecurring(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const due = await db.recurringExpense.findMany({
    where: { workspaceId, active: true, nextRunOn: { lte: new Date() } },
  });
  let created = 0;
  for (const item of due) {
    await db.$transaction(async (tx) => {
      const fresh = await tx.recurringExpense.findUnique({ where: { id: item.id } });
      if (!fresh?.active || fresh.nextRunOn > new Date()) return;
      await tx.expense.create({
        data: {
          workspaceId,
          submittedById: item.createdById,
          clientId: randomUUID(),
          merchant: item.merchant,
          description: item.description,
          categoryId: item.categoryId,
          claimedAmountPaise: item.amountPaise,
          expenseDate: fresh.nextRunOn,
        },
      });
      const fromPython = await pythonPost<{ next_run_on: string }>("/recurring/next-run", {
        from_date: fresh.nextRunOn.toISOString().slice(0, 10), frequency: item.frequency,
      });
      await tx.recurringExpense.update({
        where: { id: item.id },
        data: {
          nextRunOn: fromPython ? new Date(fromPython.next_run_on) : nextRunDate(fresh.nextRunOn, item.frequency),
          lastRunAt: new Date(),
        },
      });
      created += 1;
    });
  }
  return { created };
}

export async function setCategoryPolicy(
  userId: string,
  workspaceId: string,
  categoryId: string,
  policyLimitPaise: number | null,
) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  const category = await db.category.findFirst({ where: { id: categoryId, workspaceId } });
  if (!category) throw new HttpError(404, "Category not found");
  return db.category.update({ where: { id: categoryId }, data: { policyLimitPaise } });
}

/** Claims above their category policy limit — prompts to review, never auto-reject. */
export async function overPolicyExpenses(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const expenses = await db.expense.findMany({
    where: { workspaceId, status: "PENDING", category: { policyLimitPaise: { not: null } } },
    include: { category: { select: { name: true, policyLimitPaise: true } }, submittedBy: { select: { name: true, email: true } } },
    orderBy: { expenseDate: "desc" },
  });
  return expenses.filter((e) => isOverPolicyLimit(e.claimedAmountPaise, e.category?.policyLimitPaise));
}
