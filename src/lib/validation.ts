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

export const updateMemberRoleSchema = z.object({
  memberId: z.string().cuid(),
  role: z.enum(["OWNER", "ADMIN", "FINANCE_MANAGER", "APPROVER", "MEMBER", "VIEWER"]),
});
