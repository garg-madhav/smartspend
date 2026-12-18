import { db } from "@/lib/db";
import { approvalStatus, validateAllocations } from "@/lib/payments";
import { HttpError, requireWorkspaceMember } from "./workspaces";
import { pythonPost } from "./python-api";

async function getExpenseOr404(workspaceId: string, expenseId: string) {
  const expense = await db.expense.findFirst({ where: { id: expenseId, workspaceId } });
  if (!expense) throw new HttpError(404, "Expense not found");
  return expense;
}

export async function getExpenseDetail(userId: string, workspaceId: string, expenseId: string) {
  const member = await requireWorkspaceMember(userId, workspaceId);
  const expense = await db.expense.findFirst({
    where: { id: expenseId, workspaceId },
    include: {
      category: true,
      receipts: true,
      submittedBy: { select: { id: true, name: true, email: true } },
      approvalHistory: {
        include: { actor: { select: { name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
      comments: {
        include: { author: { select: { name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
      verificationFlags: { orderBy: { severity: "desc" } },
      witnesses: {
        include: { witness: { select: { id: true, name: true, email: true } } },
      },
      vendorConfirmations: { orderBy: { createdAt: "desc" } },
      allocations: {
        include: {
          payment: {
            include: { payer: { select: { id: true, name: true, email: true } } },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!expense) throw new HttpError(404, "Expense not found");
  return { member, expense };
}

/**
 * Approve / partially approve / reject (approvedAmountPaise = 0).
 * - Approver permission required; submitters cannot approve their own expense
 *   (except Owner, for tiny teams where the owner submits and approves).
 * - Optimistic locking on Expense.version: if two approvers act at once,
 *   only the first succeeds; the second gets 409.
 * - Approval does NOT pay or reimburse anyone. That is Phase 4.
 */
export async function decideExpense(
  actorId: string,
  workspaceId: string,
  expenseId: string,
  input: { approvedAmountPaise: number; note?: string; expectedVersion: number },
) {
  const member = await requireWorkspaceMember(actorId, workspaceId, "expense:approve");
  const expense = await getExpenseOr404(workspaceId, expenseId);

  if (expense.submittedById === actorId && member.role !== "OWNER") {
    throw new HttpError(403, "You cannot approve your own expense");
  }
  if (expense.status !== "PENDING") {
    throw new HttpError(409, "This expense has already been decided");
  }
  if (input.approvedAmountPaise > expense.claimedAmountPaise) {
    throw new HttpError(400, "Approved amount cannot exceed the claimed amount");
  }

  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/decide-expense", {
    user_id: actorId, workspace_id: workspaceId, expense_id: expenseId,
    approved_amount_paise: input.approvedAmountPaise,
    expected_version: input.expectedVersion, note: input.note ?? null,
  });
  if (writtenByPython) {
    return db.expense.findUniqueOrThrow({ where: { id: expenseId } });
  }
  const status = approvalStatus(expense.claimedAmountPaise, input.approvedAmountPaise);

  return db.$transaction(async (tx) => {
    const updated = await tx.expense.updateMany({
      where: {
        id: expenseId,
        workspaceId,
        status: "PENDING",
        version: input.expectedVersion,
      },
      data: {
        status,
        approvedAmountPaise: input.approvedAmountPaise,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw new HttpError(409, "Someone else just decided this expense — refresh and check");
    }

    await tx.expenseApprovalHistory.create({
      data: {
        workspaceId,
        expenseId,
        actorId,
        action: status,
        approvedAmountPaise: input.approvedAmountPaise,
        note: input.note,
      },
    });
    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId,
        action: `expense.${status.toLowerCase()}`,
        entityType: "Expense",
        entityId: expenseId,
        metadata: {
          claimedAmountPaise: expense.claimedAmountPaise,
          approvedAmountPaise: input.approvedAmountPaise,
        },
      },
    });
    return tx.expense.findUniqueOrThrow({ where: { id: expenseId } });
  });
}

/**
 * Record how an expense was paid: one or more payments, each allocated to
 * this expense. Supports mixed methods and multiple payers, e.g.
 * ₹600 cash by Meera + ₹400 UPI from workspace funds.
 */
export async function recordExpensePayments(
  actorId: string,
  workspaceId: string,
  expenseId: string,
  allocations: {
    source: "PERSONAL" | "WORKSPACE";
    payerUserId?: string;
    method: "CASH" | "UPI" | "BANK_TRANSFER" | "CARD" | "OTHER";
    amountPaise: number;
    reference?: string;
  }[],
) {
  await requireWorkspaceMember(actorId, workspaceId, "expense:create");
  const expense = await getExpenseOr404(workspaceId, expenseId);

  for (const a of allocations) {
    if (a.source === "PERSONAL") {
      const payerId = a.payerUserId ?? actorId;
      const payer = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: payerId } },
      });
      if (!payer) throw new HttpError(400, "Payer is not a member of this workspace");
    }
  }

  const existing = await db.paymentAllocation.aggregate({
    where: { workspaceId, expenseId },
    _sum: { amountPaise: true },
  });
  const check = validateAllocations({
    claimedPaise: expense.claimedAmountPaise,
    alreadyAllocatedPaise: existing._sum.amountPaise ?? 0,
    newAllocationPaise: allocations.map((a) => a.amountPaise),
  });
  if (!check.ok) throw new HttpError(400, check.error);
  const writtenByPython = await pythonPost<{ allocations: unknown[] }>("/db/record-payments", {
    user_id: actorId, workspace_id: workspaceId, expense_id: expenseId,
    allocations: allocations.map((a) => ({
      source: a.source, payer_user_id: a.payerUserId ?? null, method: a.method,
      amount_paise: a.amountPaise, reference: a.reference ?? null,
    })),
  });
  if (writtenByPython) {
    return db.paymentAllocation.findMany({
      where: { workspaceId, expenseId }, include: { payment: true },
      orderBy: { createdAt: "desc" }, take: allocations.length,
    });
  }

  return db.$transaction(async (tx) => {
    const created = [];
    for (const a of allocations) {
      const payment = await tx.payment.create({
        data: {
          workspaceId,
          source: a.source,
          payerUserId: a.source === "PERSONAL" ? (a.payerUserId ?? actorId) : null,
          method: a.method,
          amountPaise: a.amountPaise,
          reference: a.reference,
          createdById: actorId,
        },
      });
      created.push(
        await tx.paymentAllocation.create({
          data: { workspaceId, paymentId: payment.id, expenseId, amountPaise: a.amountPaise },
          include: { payment: true },
        }),
      );
    }
    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId,
        action: "expense.payments_recorded",
        entityType: "Expense",
        entityId: expenseId,
        metadata: { allocations: allocations.length },
      },
    });
    return created;
  });
}

export async function addExpenseComment(
  actorId: string,
  workspaceId: string,
  expenseId: string,
  body: string,
) {
  await requireWorkspaceMember(actorId, workspaceId);
  await getExpenseOr404(workspaceId, expenseId);
  return db.expenseComment.create({
    data: { workspaceId, expenseId, authorId: actorId, body },
  });
}
