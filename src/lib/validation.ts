import { z } from "zod";

/** Shared Zod schemas: validate on the server, reuse types on the client. */

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  currency: z.string().length(3).default("INR"),
});

export const createExpenseSchema = z.object({
  workspaceId: z.string().cuid(),
  merchant: z.string().trim().max(120).optional(),
  description: z.string().trim().min(3).max(500),
  categoryId: z.string().cuid().optional(),
  // Claimed amount in integer paise. Approved amount is set later by an approver.
  claimedAmountPaise: z.number().int().positive(),
  currency: z.string().length(3).default("INR"),
  expenseDate: z.coerce.date(),
  // Client-generated UUID: makes offline sync + retries idempotent.
  clientId: z.string().uuid(),
  receiptIds: z.array(z.string().cuid()).max(10).default([]),
  journeyFrom: z.string().trim().max(120).optional(),
  journeyTo: z.string().trim().max(120).optional(),
  distanceMeters: z.number().int().positive().max(2_000_000).optional(),
});

export const presignReceiptSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024), // 10 MB
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["ADMIN", "FINANCE_MANAGER", "APPROVER", "MEMBER", "VIEWER"]),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(10),
});

export const approveExpenseSchema = z.object({
  approvedAmountPaise: z.number().int().min(0),
  note: z.string().trim().max(500).optional(),
  // Optimistic locking: the version the approver saw. Prevents two approvers
  // deciding the same pending expense at the same time.
  expectedVersion: z.number().int().positive(),
});

export const recordPaymentsSchema = z.object({
  allocations: z
    .array(
      z.object({
        source: z.enum(["PERSONAL", "WORKSPACE"]),
        payerUserId: z.string().cuid().optional(),
        method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]),
        amountPaise: z.number().int().positive(),
        reference: z.string().trim().max(120).optional(),
      }),
    )
    .min(1)
    .max(20),
});

export const expenseCommentSchema = z.object({
  body: z.string().trim().min(1).max(1000),
});

export const payReimbursementSchema = z.object({
  amountPaise: z.number().int().positive(),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]),
  reference: z.string().trim().max(120).optional(),
});

export const createCashAdvanceSchema = z.object({
  receivedById: z.string().cuid(),
  amountPaise: z.number().int().positive(),
  purpose: z.string().trim().min(3).max(300),
});

export const createSettlementSchema = z.object({
  type: z.enum(["EXPENSE", "CASH_RETURN", "ADJUSTMENT"]),
  amountPaise: z.number().int().positive(),
  expenseId: z.string().cuid().optional(),
  note: z.string().trim().max(500).optional(),
});

export const createFinancialAccountSchema = z.object({
  name: z.string().trim().min(2).max(80),
  type: z.enum(["CASH", "BANK", "WALLET", "CARD"]),
  openingBalancePaise: z.number().int().min(0).default(0),
});

export const accountTransactionSchema = z.object({
  kind: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amountPaise: z.number().int().positive(),
  description: z.string().trim().min(3).max(300),
  toAccountId: z.string().cuid().optional(), // for TRANSFER
});

export const witnessRequestSchema = z.object({
  witnessUserId: z.string().cuid(),
});

export const witnessResponseSchema = z.object({
  confirm: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

export const vendorConfirmSchema = z.object({
  vendorName: z.string().trim().min(1).max(120),
  confirmedAmountPaise: z.number().int().min(0),
});

export const updateMemberRoleSchema = z.object({
  memberId: z.string().cuid(),
  role: z.enum(["OWNER", "ADMIN", "FINANCE_MANAGER", "APPROVER", "MEMBER", "VIEWER"]),
});

export const createBudgetSchema = z.object({
  name: z.string().trim().min(1).max(120),
  categoryId: z.string().cuid().optional(),
  period: z.enum(["MONTHLY", "QUARTERLY", "YEARLY", "CUSTOM"]).default("MONTHLY"),
  limitPaise: z.number().int().positive(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const importBankCsvSchema = z.object({
  financialAccountId: z.string().cuid(),
  fileName: z.string().trim().min(1).max(200),
  csv: z.string().min(1).max(2_000_000),
});

export const matchBankTransactionSchema = z.object({
  journalEntryId: z.string().cuid().optional(),
  expenseId: z.string().cuid().optional(),
  ignore: z.boolean().optional(),
  note: z.string().trim().max(500).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
});
