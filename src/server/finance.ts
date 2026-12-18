import { db } from "@/lib/db";
import {
  advanceRemainingPaise,
  reimbursementShares,
  reimbursementStatus,
} from "@/lib/reimbursements";
import { HttpError, requireWorkspaceMember } from "./workspaces";
import { pythonPost } from "./python-api";

/**
 * Create/update reimbursement records for an approved expense from its
 * personal payment allocations. Safe to run repeatedly (upsert); amounts
 * never drop below what has already been paid out.
 */
export async function syncReimbursements(
  actorId: string,
  workspaceId: string,
  expenseId: string,
) {
  await requireWorkspaceMember(actorId, workspaceId, "reimbursement:pay");
  const expense = await db.expense.findFirst({
    where: { id: expenseId, workspaceId },
    include: { allocations: { include: { payment: true } } },
  });
  if (!expense) throw new HttpError(404, "Expense not found");
  if (expense.approvedAmountPaise == null || expense.approvedAmountPaise <= 0) {
    throw new HttpError(409, "Expense must be approved before reimbursement");
  }

  const shares = reimbursementShares({
    claimedPaise: expense.claimedAmountPaise,
    approvedPaise: expense.approvedAmountPaise,
    allocations: expense.allocations.map((a) => ({
      source: a.payment.source,
      payerUserId: a.payment.payerUserId,
      amountPaise: a.amountPaise,
    })),
  });

  const results = [];
  for (const share of shares) {
    const existing = await db.reimbursement.findUnique({
      where: {
        expenseId_beneficiaryUserId: {
          expenseId,
          beneficiaryUserId: share.beneficiaryUserId,
        },
      },
      include: { payments: true },
    });
    const paid = existing?.payments.reduce((s, p) => s + p.amountPaise, 0) ?? 0;
    const amountPaise = Math.max(share.amountPaise, paid);
    results.push(
      await db.reimbursement.upsert({
        where: {
          expenseId_beneficiaryUserId: {
            expenseId,
            beneficiaryUserId: share.beneficiaryUserId,
          },
        },
        update: { amountPaise, status: reimbursementStatus(amountPaise, paid) },
        create: {
          workspaceId,
          expenseId,
          beneficiaryUserId: share.beneficiaryUserId,
          amountPaise,
        },
      }),
    );
  }
  return results;
}

export async function listReimbursements(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const rows = await db.reimbursement.findMany({
    where: { workspaceId },
    include: {
      beneficiary: { select: { id: true, name: true, email: true, upiId: true } },
      expense: { select: { id: true, description: true, merchant: true } },
      payments: { orderBy: { paidAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => {
    const paidPaise = r.payments.reduce((s, p) => s + p.amountPaise, 0);
    return { ...r, paidPaise, remainingPaise: r.amountPaise - paidPaise };
  });
}

/** Pay (part of) a reimbursement. Partial payments are first-class. */
export async function payReimbursement(
  actorId: string,
  workspaceId: string,
  reimbursementId: string,
  input: { amountPaise: number; method: string; reference?: string },
) {
  await requireWorkspaceMember(actorId, workspaceId, "reimbursement:pay");
  const reimbursement = await db.reimbursement.findFirst({
    where: { id: reimbursementId, workspaceId },
    include: { payments: true },
  });
  if (!reimbursement) throw new HttpError(404, "Reimbursement not found");

  const paid = reimbursement.payments.reduce((s, p) => s + p.amountPaise, 0);
  const remaining = reimbursement.amountPaise - paid;
  if (input.amountPaise > remaining) {
    throw new HttpError(400, "Payment exceeds the remaining reimbursement amount");
  }

  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/pay-reimbursement", {
    user_id: actorId, workspace_id: workspaceId, reimbursement_id: reimbursementId,
    amount_paise: input.amountPaise, method: input.method, reference: input.reference ?? null,
  });
  if (writtenByPython) return writtenByPython as never;
  return db.$transaction(async (tx) => {
    const payment = await tx.reimbursementPayment.create({
      data: {
        workspaceId,
        reimbursementId,
        amountPaise: input.amountPaise,
        method: input.method as never,
        reference: input.reference,
        paidById: actorId,
      },
    });
    const newPaid = paid + input.amountPaise;
    await tx.reimbursement.update({
      where: { id: reimbursementId },
      data: { status: reimbursementStatus(reimbursement.amountPaise, newPaid) },
    });
    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId,
        action: "reimbursement.paid",
        entityType: "Reimbursement",
        entityId: reimbursementId,
        metadata: { amountPaise: input.amountPaise, method: input.method },
      },
    });
    return payment;
  });
}

// ---------- Cash advances ----------

export async function createCashAdvance(
  actorId: string,
  workspaceId: string,
  input: { receivedById: string; amountPaise: number; purpose: string },
) {
  await requireWorkspaceMember(actorId, workspaceId, "reimbursement:pay");
  const receiver = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: input.receivedById } },
  });
  if (!receiver) throw new HttpError(400, "Receiver is not a member of this workspace");

  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/create-cash-advance", {
    user_id: actorId, workspace_id: workspaceId, received_by_id: input.receivedById,
    amount_paise: input.amountPaise, purpose: input.purpose,
  });
  if (writtenByPython) return writtenByPython as never;
  const advance = await db.cashAdvance.create({
    data: {
      workspaceId,
      givenById: actorId,
      receivedById: input.receivedById,
      amountPaise: input.amountPaise,
      purpose: input.purpose,
    },
  });
  await db.auditLog.create({
    data: {
      workspaceId,
      actorId,
      action: "cash_advance.created",
      entityType: "CashAdvance",
      entityId: advance.id,
      metadata: { amountPaise: input.amountPaise, receivedById: input.receivedById },
    },
  });
  return advance;
}

export async function listCashAdvances(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const rows = await db.cashAdvance.findMany({
    where: { workspaceId },
    include: {
      givenBy: { select: { name: true, email: true } },
      receivedBy: { select: { id: true, name: true, email: true } },
      settlements: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((a) => ({
    ...a,
    remainingPaise: advanceRemainingPaise({
      advancePaise: a.amountPaise,
      settlements: a.settlements,
    }),
  }));
}

/**
 * Record spending/returning advance cash.
 * - EXPENSE settlements link an expense and are confirmed immediately.
 * - CASH_RETURN starts PENDING_CONFIRMATION: the person receiving the cash
 *   back must confirm the actual amount (see confirmSettlement).
 * - ADJUSTMENT needs finance permission + note.
 */
export async function createSettlement(
  actorId: string,
  workspaceId: string,
  advanceId: string,
  input: { type: string; amountPaise: number; expenseId?: string; note?: string },
) {
  const member = await requireWorkspaceMember(actorId, workspaceId);
  const advance = await db.cashAdvance.findFirst({
    where: { id: advanceId, workspaceId },
    include: { settlements: true },
  });
  if (!advance) throw new HttpError(404, "Cash advance not found");
  if (advance.status === "SETTLED") throw new HttpError(409, "Advance already settled");

  if (input.type === "ADJUSTMENT") {
    await requireWorkspaceMember(actorId, workspaceId, "reimbursement:pay");
    if (!input.note) throw new HttpError(400, "Adjustments need a note explaining why");
  }
  if (input.type === "EXPENSE") {
    if (!input.expenseId) throw new HttpError(400, "Link the expense spent from this advance");
    const expense = await db.expense.findFirst({
      where: { id: input.expenseId, workspaceId },
    });
    if (!expense) throw new HttpError(404, "Expense not found");
    if (input.amountPaise > expense.claimedAmountPaise) {
      throw new HttpError(400, "Settlement exceeds the linked expense amount");
    }
  }

  const remaining = advanceRemainingPaise({
    advancePaise: advance.amountPaise,
    settlements: advance.settlements,
  });
  if (input.amountPaise > remaining) {
    throw new HttpError(400, "Settlement exceeds the remaining advance cash");
  }

  const settlement = await db.cashAdvanceSettlement.create({
    data: {
      workspaceId,
      advanceId,
      type: input.type as never,
      amountPaise: input.amountPaise,
      expenseId: input.expenseId,
      note: input.note,
      status: input.type === "CASH_RETURN" ? "PENDING_CONFIRMATION" : "CONFIRMED",
      createdById: actorId,
      confirmedById: input.type === "CASH_RETURN" ? null : actorId,
      confirmedAt: input.type === "CASH_RETURN" ? null : new Date(),
    },
  });

  await maybeSettleAdvance(advanceId);
  await db.auditLog.create({
    data: {
      workspaceId,
      actorId,
      action: `cash_advance.settlement_${input.type.toLowerCase()}`,
      entityType: "CashAdvance",
      entityId: advanceId,
      metadata: { amountPaise: input.amountPaise, byRole: member.role },
    },
  });
  return settlement;
}

/** Confirm returned cash. Confirmer must not be the person who recorded it. */
export async function confirmSettlement(
  actorId: string,
  workspaceId: string,
  settlementId: string,
  approve: boolean,
) {
  await requireWorkspaceMember(actorId, workspaceId, "reimbursement:pay");
  const settlement = await db.cashAdvanceSettlement.findFirst({
    where: { id: settlementId, workspaceId },
  });
  if (!settlement) throw new HttpError(404, "Settlement not found");
  if (settlement.status !== "PENDING_CONFIRMATION") {
    throw new HttpError(409, "Settlement already decided");
  }
  if (settlement.createdById === actorId) {
    throw new HttpError(403, "The person returning cash cannot confirm it themselves");
  }

  const updated = await db.cashAdvanceSettlement.update({
    where: { id: settlementId },
    data: {
      status: approve ? "CONFIRMED" : "REJECTED",
      confirmedById: actorId,
      confirmedAt: new Date(),
    },
  });
  await maybeSettleAdvance(settlement.advanceId);
  return updated;
}

async function maybeSettleAdvance(advanceId: string) {
  const advance = await db.cashAdvance.findUnique({
    where: { id: advanceId },
    include: { settlements: true },
  });
  if (!advance || advance.status === "SETTLED") return;
  const remaining = advanceRemainingPaise({
    advancePaise: advance.amountPaise,
    settlements: advance.settlements,
  });
  if (remaining === 0) {
    await db.cashAdvance.update({
      where: { id: advanceId },
      data: { status: "SETTLED", settledAt: new Date() },
    });
  }
}
