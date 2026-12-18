import { db } from "@/lib/db";
import { generateToken, hashToken } from "@/lib/tokens";
import { assessCashExpense } from "@/lib/verification";
import { HttpError, requireWorkspaceMember } from "./workspaces";

/**
 * Run cash-verification checks for an expense and upsert flags.
 * Flags guide approvers; they never auto-reject or accuse anyone.
 */
export async function runVerificationChecks(
  actorId: string,
  workspaceId: string,
  expenseId: string,
) {
  await requireWorkspaceMember(actorId, workspaceId);
  const expense = await db.expense.findFirst({
    where: { id: expenseId, workspaceId },
    include: {
      category: true,
      receipts: true,
      allocations: { include: { payment: true } },
      vendorConfirmations: { where: { status: "CONFIRMED" } },
    },
  });
  if (!expense) throw new HttpError(404, "Expense not found");

  const settings = await db.workspaceSettings.findUnique({ where: { workspaceId } });
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recent = await db.expense.findMany({
    where: {
      workspaceId,
      submittedById: expense.submittedById,
      createdAt: { gte: since },
      id: { not: expenseId },
    },
    include: { allocations: { include: { payment: true } } },
  });
  const recentCash = recent.filter((e) =>
    e.allocations.some((a) => a.payment.method === "CASH"),
  );
  const duplicate = recent.some(
    (e) =>
      e.claimedAmountPaise === expense.claimedAmountPaise &&
      Math.abs(e.expenseDate.getTime() - expense.expenseDate.getTime()) < 24 * 60 * 60 * 1000,
  );

  const flags = assessCashExpense({
    expenseId,
    claimedPaise: expense.claimedAmountPaise,
    estimatedFarePaise: expense.estimatedFarePaise,
    isCash: expense.allocations.some((a) => a.payment.method === "CASH"),
    hasReceipt: expense.receipts.length > 0,
    isTravel: expense.category?.name.toLowerCase() === "travel",
    hasJourney: Boolean(expense.journeyFrom && expense.journeyTo),
    cashEvidenceThresholdPaise: settings?.cashEvidenceThresholdPaise ?? 50000,
    submitterCashClaimsLast30Days: recentCash.length,
    submitterRoundAmountClaimsLast30Days: recentCash.filter(
      (e) => e.claimedAmountPaise % 5000 === 0,
    ).length,
    possibleDuplicate: duplicate,
    randomCheckPercent: settings?.randomCheckPercent ?? 10,
    vendorConfirmedPaise: expense.vendorConfirmations[0]?.confirmedAmountPaise ?? null,
  });

  for (const flag of flags) {
    await db.verificationFlag.upsert({
      where: { expenseId_type: { expenseId, type: flag.type } },
      update: { severity: flag.severity, details: flag.details as never },
      create: {
        workspaceId,
        expenseId,
        type: flag.type,
        severity: flag.severity,
        details: flag.details as never,
      },
    });
  }
  return db.verificationFlag.findMany({
    where: { workspaceId, expenseId },
    orderBy: { severity: "desc" },
  });
}

export async function requestWitness(
  actorId: string,
  workspaceId: string,
  expenseId: string,
  witnessUserId: string,
) {
  await requireWorkspaceMember(actorId, workspaceId);
  const expense = await db.expense.findFirst({ where: { id: expenseId, workspaceId } });
  if (!expense) throw new HttpError(404, "Expense not found");
  if (witnessUserId === expense.submittedById) {
    throw new HttpError(400, "The submitter cannot witness their own expense");
  }
  const witness = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: witnessUserId } },
  });
  if (!witness) throw new HttpError(400, "Witness is not a workspace member");

  return db.expenseWitness.upsert({
    where: { expenseId_witnessUserId: { expenseId, witnessUserId } },
    update: { status: "PENDING", respondedAt: null },
    create: { workspaceId, expenseId, witnessUserId },
  });
}

export async function respondAsWitness(
  actorId: string,
  workspaceId: string,
  expenseId: string,
  confirm: boolean,
  note?: string,
) {
  await requireWorkspaceMember(actorId, workspaceId);
  const request = await db.expenseWitness.findUnique({
    where: { expenseId_witnessUserId: { expenseId, witnessUserId: actorId } },
  });
  if (!request || request.workspaceId !== workspaceId) {
    throw new HttpError(404, "Witness request not found");
  }
  return db.expenseWitness.update({
    where: { id: request.id },
    data: {
      status: confirm ? "CONFIRMED" : "DECLINED",
      note,
      respondedAt: new Date(),
    },
  });
}

/**
 * Create a one-time vendor/driver confirmation link (show as QR or share).
 * The vendor enters the amount THEY received — without seeing the claim first
 * in the ideal flow; here the page asks for the amount before revealing it.
 */
export async function createVendorConfirmation(
  actorId: string,
  workspaceId: string,
  expenseId: string,
) {
  await requireWorkspaceMember(actorId, workspaceId, "expense:create");
  const expense = await db.expense.findFirst({ where: { id: expenseId, workspaceId } });
  if (!expense) throw new HttpError(404, "Expense not found");

  const token = generateToken();
  const confirmation = await db.vendorConfirmation.create({
    data: {
      workspaceId,
      expenseId,
      tokenHash: hashToken(token),
      claimedAmountPaise: expense.claimedAmountPaise,
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      createdById: actorId,
    },
  });
  return { confirmationId: confirmation.id, verifyPath: `/verify/${token}` };
}

/** Public endpoint logic: vendor confirms amount received. No login. */
export async function confirmAsVendor(
  token: string,
  vendorName: string,
  confirmedAmountPaise: number,
) {
  const confirmation = await db.vendorConfirmation.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!confirmation || confirmation.status !== "PENDING") {
    throw new HttpError(404, "Confirmation link is invalid or already used");
  }
  if (confirmation.expiresAt < new Date()) {
    await db.vendorConfirmation.update({
      where: { id: confirmation.id },
      data: { status: "EXPIRED" },
    });
    throw new HttpError(410, "Confirmation link expired");
  }

  const updated = await db.vendorConfirmation.update({
    where: { id: confirmation.id },
    data: {
      status: "CONFIRMED",
      vendorName,
      confirmedAmountPaise,
      confirmedAt: new Date(),
    },
  });

  if (confirmedAmountPaise !== confirmation.claimedAmountPaise) {
    await db.verificationFlag.upsert({
      where: {
        expenseId_type: { expenseId: confirmation.expenseId, type: "VENDOR_AMOUNT_MISMATCH" },
      },
      update: {
        severity: 3,
        details: {
          claimedPaise: confirmation.claimedAmountPaise,
          vendorConfirmedPaise: confirmedAmountPaise,
        },
      },
      create: {
        workspaceId: confirmation.workspaceId,
        expenseId: confirmation.expenseId,
        type: "VENDOR_AMOUNT_MISMATCH",
        severity: 3,
        details: {
          claimedPaise: confirmation.claimedAmountPaise,
          vendorConfirmedPaise: confirmedAmountPaise,
        },
      },
    });
  }
  return updated;
}
