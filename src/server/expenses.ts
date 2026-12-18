import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { CreateExpenseInput } from "@/lib/validation";
import { HttpError, requireWorkspaceMember } from "./workspaces";
import { pythonPost } from "./python-api";
import { signedDownloadUrl, signedUploadUrl } from "./storage";
import { extractReceipt } from "./extract-receipt";
import { estimateFarePaise } from "@/lib/verification";

export const DEFAULT_CATEGORIES = [
  "Travel",
  "Food",
  "Equipment",
  "Software",
  "Venue",
  "Printing",
  "Other",
];

export async function listCategories(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  return db.category.findMany({ where: { workspaceId }, orderBy: { name: "asc" } });
}

export async function createCategory(userId: string, workspaceId: string, name: string) {
  await requireWorkspaceMember(userId, workspaceId, "account:manage");
  return db.category.upsert({
    where: { workspaceId_name: { workspaceId, name } },
    update: {},
    create: { workspaceId, name },
  });
}

/**
 * Step 1 of receipt upload: validate, create the Receipt row, return a
 * short-lived signed PUT URL. The file goes browser -> storage directly.
 */
export async function presignReceipt(
  userId: string,
  workspaceId: string,
  input: { fileName: string; mimeType: string; sizeBytes: number },
) {
  await requireWorkspaceMember(userId, workspaceId, "expense:create");
  const ext = input.fileName.split(".").pop()?.toLowerCase() ?? "bin";
  const storageKey = `workspaces/${workspaceId}/receipts/${randomUUID()}.${ext}`;

  const receipt = await db.receipt.create({
    data: {
      workspaceId,
      uploadedById: userId,
      storageKey,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    },
  });
  const uploadUrl = await signedUploadUrl(storageKey, input.mimeType, input.sizeBytes);
  return { receiptId: receipt.id, uploadUrl };
}

/**
 * Step 2: browser confirms the upload finished. We mark it UPLOADED and try
 * AI extraction. If AI is unconfigured/fails, the receipt is kept and the
 * user fills the form manually — extraction never blocks submission.
 */
export async function completeReceipt(userId: string, workspaceId: string, receiptId: string) {
  await requireWorkspaceMember(userId, workspaceId, "expense:create");
  const receipt = await db.receipt.findFirst({
    where: { id: receiptId, workspaceId, uploadedById: userId },
  });
  if (!receipt) throw new HttpError(404, "Receipt not found");

  let extractionStatus: "SUCCEEDED" | "FAILED" | "SKIPPED" = "SKIPPED";
  let extractedData = null;
  if (receipt.mimeType.startsWith("image/")) {
    try {
      const url = await signedDownloadUrl(receipt.storageKey);
      const extracted = await extractReceipt(url);
      if (extracted) {
        extractionStatus = "SUCCEEDED";
        extractedData = extracted;
      }
    } catch {
      extractionStatus = "FAILED";
    }
  }

  return db.receipt.update({
    where: { id: receiptId },
    data: { status: "UPLOADED", extractionStatus, extractedData: extractedData ?? undefined },
  });
}

export async function receiptDownloadUrl(userId: string, workspaceId: string, receiptId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const receipt = await db.receipt.findFirst({ where: { id: receiptId, workspaceId } });
  if (!receipt) throw new HttpError(404, "Receipt not found");
  return signedDownloadUrl(receipt.storageKey);
}

/**
 * Create an expense. Idempotent on (workspaceId, clientId): a retried or
 * offline-synced submission returns the existing expense instead of duplicating.
 * Status starts PENDING — creation is not approval (Phase 3).
 */
export async function createExpense(userId: string, input: CreateExpenseInput) {
  await requireWorkspaceMember(userId, input.workspaceId, "expense:create");
  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/create-expense", {
    user_id: userId, workspace_id: input.workspaceId, client_id: input.clientId,
    merchant: input.merchant ?? null, description: input.description,
    category_id: input.categoryId ?? null, journey_from: input.journeyFrom ?? null,
    journey_to: input.journeyTo ?? null, distance_meters: input.distanceMeters ?? null,
    expense_date: input.expenseDate.toISOString(), currency: input.currency,
    claimed_amount_paise: input.claimedAmountPaise, receipt_ids: input.receiptIds,
  });
  if (writtenByPython) {
    return db.expense.findUniqueOrThrow({
      where: { id: String(writtenByPython.id) },
      include: { category: true, receipts: true },
    });
  }

  const existing = await db.expense.findUnique({
    where: { workspaceId_clientId: { workspaceId: input.workspaceId, clientId: input.clientId } },
    include: { category: true, receipts: true },
  });
  if (existing) return existing;

  if (input.categoryId) {
    const category = await db.category.findFirst({
      where: { id: input.categoryId, workspaceId: input.workspaceId },
    });
    if (!category) throw new HttpError(400, "Category does not belong to this workspace");
  }

  const settings = await db.workspaceSettings.findUnique({
    where: { workspaceId: input.workspaceId },
  });
  return db.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        workspaceId: input.workspaceId,
        submittedById: userId,
        clientId: input.clientId,
        merchant: input.merchant,
        description: input.description,
        categoryId: input.categoryId,
        expenseDate: input.expenseDate,
        currency: input.currency,
        claimedAmountPaise: input.claimedAmountPaise,
        journeyFrom: input.journeyFrom,
        journeyTo: input.journeyTo,
        distanceMeters: input.distanceMeters,
        estimatedFarePaise: input.distanceMeters
          ? estimateFarePaise({
              distanceMeters: input.distanceMeters,
              basePaise: settings?.fareBasePaise ?? 3000,
              perKmPaise: settings?.farePerKmPaise ?? 1500,
            })
          : undefined,
      },
    });

    if (input.receiptIds.length > 0) {
      // Only attach this user's unattached, uploaded receipts from this workspace.
      const attached = await tx.receipt.updateMany({
        where: {
          id: { in: input.receiptIds },
          workspaceId: input.workspaceId,
          uploadedById: userId,
          expenseId: null,
          status: "UPLOADED",
        },
        data: { expenseId: expense.id },
      });
      if (attached.count !== input.receiptIds.length) {
        throw new HttpError(400, "One or more receipts could not be attached");
      }
    }

    await tx.auditLog.create({
      data: {
        workspaceId: input.workspaceId,
        actorId: userId,
        action: "expense.created",
        entityType: "Expense",
        entityId: expense.id,
        metadata: { claimedAmountPaise: input.claimedAmountPaise },
      },
    });

    return tx.expense.findUniqueOrThrow({
      where: { id: expense.id },
      include: { category: true, receipts: true },
    });
  });
}

export async function listExpenses(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  return db.expense.findMany({
    where: { workspaceId },
    include: {
      category: true,
      receipts: { select: { id: true, fileName: true } },
      submittedBy: { select: { name: true, email: true } },
    },
    orderBy: { expenseDate: "desc" },
    take: 100,
  });
}
