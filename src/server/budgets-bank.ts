import { createHash } from "crypto";
import { db } from "@/lib/db";
import { bankRowDedupeKey, matchScore, parseBankCsv } from "@/lib/bank-csv";
import { budgetStatus } from "@/lib/budgets";
import { HttpError, requireWorkspaceMember } from "./workspaces";

export async function createBudget(
  actorId: string,
  workspaceId: string,
  input: {
    name: string;
    categoryId?: string;
    period: "MONTHLY" | "QUARTERLY" | "YEARLY" | "CUSTOM";
    limitPaise: number;
    startsOn: string;
    endsOn: string;
  },
) {
  await requireWorkspaceMember(actorId, workspaceId, "finance:manage");
  if (input.endsOn < input.startsOn) throw new HttpError(400, "End date is before start date");
  if (input.categoryId) {
    const category = await db.category.findFirst({
      where: { id: input.categoryId, workspaceId },
    });
    if (!category) throw new HttpError(400, "Category not found in this workspace");
  }
  return db.budget.create({
    data: {
      workspaceId,
      categoryId: input.categoryId,
      name: input.name,
      period: input.period,
      limitPaise: input.limitPaise,
      startsOn: new Date(`${input.startsOn}T00:00:00.000Z`),
      endsOn: new Date(`${input.endsOn}T23:59:59.999Z`),
      createdById: actorId,
    },
  });
}

/** Budgets with spent = approved expense amounts in the period (by category). */
export async function listBudgets(actorId: string, workspaceId: string) {
  await requireWorkspaceMember(actorId, workspaceId);
  const budgets = await db.budget.findMany({
    where: { workspaceId },
    include: { category: true },
    orderBy: { startsOn: "desc" },
  });
  return Promise.all(
    budgets.map(async (budget) => {
      const spent = await db.expense.aggregate({
        where: {
          workspaceId,
          status: { in: ["APPROVED", "PARTIALLY_APPROVED"] },
          expenseDate: { gte: budget.startsOn, lte: budget.endsOn },
          ...(budget.categoryId ? { categoryId: budget.categoryId } : {}),
        },
        _sum: { approvedAmountPaise: true },
      });
      return {
        ...budget,
        ...budgetStatus(budget.limitPaise, spent._sum.approvedAmountPaise ?? 0),
      };
    }),
  );
}

export async function importBankCsv(
  actorId: string,
  workspaceId: string,
  input: { financialAccountId: string; fileName: string; csv: string },
) {
  await requireWorkspaceMember(actorId, workspaceId, "finance:manage");
  const account = await db.financialAccount.findFirst({
    where: { id: input.financialAccountId, workspaceId },
  });
  if (!account) throw new HttpError(404, "Financial account not found");

  const { rows, skipped } = parseBankCsv(input.csv);

  return db.$transaction(async (tx) => {
    const bankImport = await tx.bankStatementImport.create({
      data: {
        workspaceId,
        financialAccountId: account.id,
        fileName: input.fileName,
        importedById: actorId,
      },
    });
    let imported = 0;
    let duplicates = 0;
    for (const row of rows) {
      const dedupeHash = createHash("sha256")
        .update(bankRowDedupeKey(row))
        .digest("hex");
      const existing = await tx.bankTransaction.findUnique({
        where: {
          workspaceId_financialAccountId_dedupeHash: {
            workspaceId,
            financialAccountId: account.id,
            dedupeHash,
          },
        },
      });
      if (existing) {
        duplicates++;
        continue;
      }
      await tx.bankTransaction.create({
        data: {
          workspaceId,
          importId: bankImport.id,
          financialAccountId: account.id,
          transactionDate: new Date(`${row.date}T00:00:00.000Z`),
          description: row.description,
          amountPaise: row.amountPaise,
          balancePaise: row.balancePaise,
          reference: row.reference,
          dedupeHash,
        },
      });
      imported++;
    }
    await tx.bankStatementImport.update({
      where: { id: bankImport.id },
      data: { rowCount: imported, duplicateCount: duplicates },
    });
    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId,
        action: "bank.statement_imported",
        entityType: "BankStatementImport",
        entityId: bankImport.id,
        metadata: { imported, duplicates, skipped },
      },
    });
    return { importId: bankImport.id, imported, duplicates, skipped };
  });
}

export async function listBankTransactions(actorId: string, workspaceId: string) {
  await requireWorkspaceMember(actorId, workspaceId, "finance:manage");
  return db.bankTransaction.findMany({
    where: { workspaceId },
    include: { financialAccount: true, match: true },
    orderBy: { transactionDate: "desc" },
    take: 200,
  });
}

/**
 * Auto-match unmatched bank rows to journal entries on the same account:
 * exact amount, within 7 days, best score wins, each journal used once.
 */
export async function autoMatchBankTransactions(actorId: string, workspaceId: string) {
  await requireWorkspaceMember(actorId, workspaceId, "finance:manage");
  const unmatched = await db.bankTransaction.findMany({
    where: { workspaceId, status: "UNMATCHED" },
    include: { financialAccount: true },
  });
  const alreadyMatched = await db.reconciliationMatch.findMany({
    where: { workspaceId, journalEntryId: { not: null } },
    select: { journalEntryId: true },
  });
  const usedJournals = new Set(alreadyMatched.map((m) => m.journalEntryId));

  const journals = await db.journalEntry.findMany({
    where: { workspaceId },
    include: { lines: true },
  });

  let matched = 0;
  for (const bank of unmatched) {
    let best: { journalId: string; score: number } | null = null;
    for (const journal of journals) {
      if (usedJournals.has(journal.id)) continue;
      const line = journal.lines.find(
        (l) => l.ledgerAccountId === bank.financialAccount.ledgerAccountId,
      );
      if (!line) continue;
      const signed = line.debitPaise - line.creditPaise;
      const score = matchScore(
        { amountPaise: bank.amountPaise, date: bank.transactionDate },
        { amountPaise: signed, date: journal.entryDate },
      );
      if (score > 0 && (!best || score > best.score)) {
        best = { journalId: journal.id, score };
      }
    }
    if (best) {
      await db.$transaction([
        db.reconciliationMatch.create({
          data: {
            workspaceId,
            bankTransactionId: bank.id,
            journalEntryId: best.journalId,
            note: `Auto-matched (score ${best.score})`,
            matchedById: actorId,
          },
        }),
        db.bankTransaction.update({
          where: { id: bank.id },
          data: { status: "MATCHED" },
        }),
      ]);
      usedJournals.add(best.journalId);
      matched++;
    }
  }
  return { matched, remaining: unmatched.length - matched };
}

export async function matchBankTransaction(
  actorId: string,
  workspaceId: string,
  bankTransactionId: string,
  input: { journalEntryId?: string; expenseId?: string; ignore?: boolean; note?: string },
) {
  await requireWorkspaceMember(actorId, workspaceId, "finance:manage");
  const bank = await db.bankTransaction.findFirst({
    where: { id: bankTransactionId, workspaceId },
  });
  if (!bank) throw new HttpError(404, "Bank transaction not found");

  if (input.ignore) {
    return db.bankTransaction.update({
      where: { id: bank.id },
      data: { status: "IGNORED" },
    });
  }
  if (!input.journalEntryId && !input.expenseId) {
    throw new HttpError(400, "Choose a journal entry or expense to match");
  }
  if (input.journalEntryId) {
    const journal = await db.journalEntry.findFirst({
      where: { id: input.journalEntryId, workspaceId },
    });
    if (!journal) throw new HttpError(400, "Journal entry not found in this workspace");
  }
  if (input.expenseId) {
    const expense = await db.expense.findFirst({
      where: { id: input.expenseId, workspaceId },
    });
    if (!expense) throw new HttpError(400, "Expense not found in this workspace");
  }

  return db.$transaction(async (tx) => {
    const match = await tx.reconciliationMatch.upsert({
      where: { bankTransactionId: bank.id },
      update: {
        journalEntryId: input.journalEntryId,
        expenseId: input.expenseId,
        note: input.note,
        matchedById: actorId,
      },
      create: {
        workspaceId,
        bankTransactionId: bank.id,
        journalEntryId: input.journalEntryId,
        expenseId: input.expenseId,
        note: input.note,
        matchedById: actorId,
      },
    });
    await tx.bankTransaction.update({
      where: { id: bank.id },
      data: { status: "MATCHED" },
    });
    return match;
  });
}
