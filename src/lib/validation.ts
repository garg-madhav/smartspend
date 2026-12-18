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
