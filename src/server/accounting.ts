import { db } from "@/lib/db";
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  ledgerBalancePaise,
  validateJournal,
  type JournalLineInput,
} from "@/lib/accounting";
import { reimbursementShares } from "@/lib/reimbursements";
import { HttpError, requireWorkspaceMember } from "./workspaces";

/** Create the default chart of accounts if missing. Idempotent. */
export async function ensureChartOfAccounts(workspaceId: string) {
  for (const account of DEFAULT_CHART_OF_ACCOUNTS) {
    await db.ledgerAccount.upsert({
      where: { workspaceId_code: { workspaceId, code: account.code } },
      update: {},
      create: { workspaceId, code: account.code, name: account.name, type: account.type },
    });
  }
  return db.ledgerAccount.findMany({ where: { workspaceId }, orderBy: { code: "asc" } });
}

async function ledgerByCode(workspaceId: string, code: string) {
  await ensureChartOfAccounts(workspaceId);
  return db.ledgerAccount.findUniqueOrThrow({
    where: { workspaceId_code: { workspaceId, code } },
  });
}

/**
 * Post a balanced journal entry. Posted entries are immutable — there is
 * deliberately no update/delete API. Fix mistakes with reverseJournalEntry().
 */
export async function postJournalEntry(
  actorId: string,
  workspaceId: string,
  input: {
    description: string;
    lines: JournalLineInput[];
    sourceType?: string;
    sourceId?: string;
    reversalOfId?: string;
  },
) {
  const check = validateJournal(input.lines);
  if (!check.ok) throw new HttpError(400, check.error);

  const accountIds = [...new Set(input.lines.map((l) => l.ledgerAccountId))];
  const accounts = await db.ledgerAccount.findMany({
    where: { id: { in: accountIds }, workspaceId },
  });
  if (accounts.length !== accountIds.length) {
    throw new HttpError(400, "A journal line references an account outside this workspace");
  }

  return db.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: {
        workspaceId,
        description: input.description,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        reversalOfId: input.reversalOfId,
        createdById: actorId,
        lines: {
          create: input.lines.map((l) => ({ workspaceId, ...l })),
        },
      },
      include: { lines: true },
    });
    await tx.auditLog.create({
      data: {
        workspaceId,
        actorId,
        action: "journal.posted",
        entityType: "JournalEntry",
        entityId: entry.id,
        metadata: { totalPaise: check.totalPaise, sourceType: input.sourceType },
      },
    });
    return entry;
  });
}

export async function reverseJournalEntry(
  actorId: string,
  workspaceId: string,
  entryId: string,
  reason: string,
) {
  await requireWorkspaceMember(actorId, workspaceId, "account:manage");
  const original = await db.journalEntry.findFirst({
    where: { id: entryId, workspaceId },
    include: { lines: true },
  });
  if (!original) throw new HttpError(404, "Journal entry not found");
  if (original.status === "REVERSED") throw new HttpError(409, "Entry already reversed");

  const reversal = await postJournalEntry(actorId, workspaceId, {
    description: `Reversal of "${original.description}": ${reason}`,
    sourceType: "REVERSAL",
    sourceId: original.id,
    reversalOfId: original.id,
    lines: original.lines.map((l) => ({
      ledgerAccountId: l.ledgerAccountId,
      debitPaise: l.creditPaise,
      creditPaise: l.debitPaise,
    })),
  });
  await db.journalEntry.update({
    where: { id: original.id },
    data: { status: "REVERSED" },
  });
  return reversal;
}

const TYPE_TO_CODE: Record<string, string> = {
  CASH: "1000",
  BANK: "1010",
  WALLET: "1020",
  CARD: "2100",
};

export async function createFinancialAccount(
  actorId: string,
  workspaceId: string,
  input: { name: string; type: string; openingBalancePaise: number },
) {
  await requireWorkspaceMember(actorId, workspaceId, "account:manage");
  await ensureChartOfAccounts(workspaceId);

  // Each financial account gets its own ledger account (unique code).
  const count = await db.financialAccount.count({ where: { workspaceId } });
  const ledger = await db.ledgerAccount.create({
    data: {
      workspaceId,
      code: `${TYPE_TO_CODE[input.type]}-${count + 1}`,
      name: input.name,
      type: input.type === "CARD" ? "LIABILITY" : "ASSET",
    },
  });
  const account = await db.financialAccount.create({
    data: {
      workspaceId,
      name: input.name,
      type: input.type as never,
      openingBalancePaise: input.openingBalancePaise,
      ledgerAccountId: ledger.id,
    },
  });

  if (input.openingBalancePaise > 0) {
    const equity = await ledgerByCode(workspaceId, "3000");
    const isCard = input.type === "CARD";
    await postJournalEntry(actorId, workspaceId, {
      description: `Opening balance: ${input.name}`,
      sourceType: "OPENING_BALANCE",
      sourceId: account.id,
      lines: isCard
        ? [
            { ledgerAccountId: equity.id, debitPaise: input.openingBalancePaise, creditPaise: 0 },
            { ledgerAccountId: ledger.id, debitPaise: 0, creditPaise: input.openingBalancePaise },
          ]
        : [
            { ledgerAccountId: ledger.id, debitPaise: input.openingBalancePaise, creditPaise: 0 },
            { ledgerAccountId: equity.id, debitPaise: 0, creditPaise: input.openingBalancePaise },
          ],
    });
  }
  return account;
}

export async function listFinancialAccounts(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const accounts = await db.financialAccount.findMany({
    where: { workspaceId, isActive: true },
    include: { ledgerAccount: true },
    orderBy: { createdAt: "asc" },
  });
  const withBalances = [];
  for (const account of accounts) {
    const totals = await db.journalLine.aggregate({
      where: { workspaceId, ledgerAccountId: account.ledgerAccountId },
      _sum: { debitPaise: true, creditPaise: true },
    });
    withBalances.push({
      ...account,
      balancePaise: ledgerBalancePaise(account.ledgerAccount.type, {
        debitPaise: totals._sum.debitPaise ?? 0,
        creditPaise: totals._sum.creditPaise ?? 0,
      }),
    });
  }
  return withBalances;
}

/** Income into an account, expense out of it, or transfer between accounts. */
export async function recordAccountTransaction(
  actorId: string,
  workspaceId: string,
  accountId: string,
  input: { kind: string; amountPaise: number; description: string; toAccountId?: string },
) {
  await requireWorkspaceMember(actorId, workspaceId, "account:manage");
  const account = await db.financialAccount.findFirst({
    where: { id: accountId, workspaceId },
  });
  if (!account) throw new HttpError(404, "Account not found");

  if (input.kind === "INCOME") {
    const income = await ledgerByCode(workspaceId, "4000");
    return postJournalEntry(actorId, workspaceId, {
      description: input.description,
      sourceType: "INCOME",
      sourceId: account.id,
      lines: [
        { ledgerAccountId: account.ledgerAccountId, debitPaise: input.amountPaise, creditPaise: 0 },
        { ledgerAccountId: income.id, debitPaise: 0, creditPaise: input.amountPaise },
      ],
    });
  }
  if (input.kind === "EXPENSE") {
    const expenses = await ledgerByCode(workspaceId, "5000");
    return postJournalEntry(actorId, workspaceId, {
      description: input.description,
      sourceType: "ACCOUNT_EXPENSE",
      sourceId: account.id,
      lines: [
        { ledgerAccountId: expenses.id, debitPaise: input.amountPaise, creditPaise: 0 },
        { ledgerAccountId: account.ledgerAccountId, debitPaise: 0, creditPaise: input.amountPaise },
      ],
    });
  }
  // TRANSFER
  if (!input.toAccountId || input.toAccountId === accountId) {
    throw new HttpError(400, "Choose a different destination account");
  }
  const destination = await db.financialAccount.findFirst({
    where: { id: input.toAccountId, workspaceId },
  });
  if (!destination) throw new HttpError(404, "Destination account not found");
  return postJournalEntry(actorId, workspaceId, {
    description: input.description,
    sourceType: "TRANSFER",
    sourceId: account.id,
    lines: [
      { ledgerAccountId: destination.ledgerAccountId, debitPaise: input.amountPaise, creditPaise: 0 },
      { ledgerAccountId: account.ledgerAccountId, debitPaise: 0, creditPaise: input.amountPaise },
    ],
  });
}

export async function trialBalance(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const accounts = await ensureChartOfAccounts(workspaceId);
  const allLedger = await db.ledgerAccount.findMany({
    where: { workspaceId },
    orderBy: { code: "asc" },
  });
  void accounts;
  const rows = [];
  let totalDebits = 0;
  let totalCredits = 0;
  for (const account of allLedger) {
    const totals = await db.journalLine.aggregate({
      where: { workspaceId, ledgerAccountId: account.id },
      _sum: { debitPaise: true, creditPaise: true },
    });
    const debitPaise = totals._sum.debitPaise ?? 0;
    const creditPaise = totals._sum.creditPaise ?? 0;
    if (debitPaise === 0 && creditPaise === 0) continue;
    totalDebits += debitPaise;
    totalCredits += creditPaise;
    rows.push({
      ...account,
      debitPaise,
      creditPaise,
      balancePaise: ledgerBalancePaise(account.type, { debitPaise, creditPaise }),
    });
  }
  return { rows, totalDebits, totalCredits, balanced: totalDebits === totalCredits };
}

export async function listJournalEntries(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  return db.journalEntry.findMany({
    where: { workspaceId },
    include: { lines: { include: { ledgerAccount: true } } },
    orderBy: { entryDate: "desc" },
    take: 50,
  });
}

/**
 * Post the accounting impact of an approved expense (idempotent per expense):
 *   Dr Operating Expenses        approved amount
 *   Cr Reimbursements Payable    personal-payer share (owed to members)
 *   Cr Accounts Payable          remainder (workspace-funded portion)
 */
export async function postApprovedExpense(
  actorId: string,
  workspaceId: string,
  expenseId: string,
) {
  await requireWorkspaceMember(actorId, workspaceId, "account:manage");
  const existing = await db.journalEntry.findFirst({
    where: { workspaceId, sourceType: "EXPENSE_APPROVAL", sourceId: expenseId },
  });
  if (existing) return existing;

  const expense = await db.expense.findFirst({
    where: { id: expenseId, workspaceId },
    include: { allocations: { include: { payment: true } } },
  });
  if (!expense) throw new HttpError(404, "Expense not found");
  if (!expense.approvedAmountPaise || expense.approvedAmountPaise <= 0) {
    throw new HttpError(409, "Expense must be approved first");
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
  const owedPaise = shares.reduce((s, x) => s + x.amountPaise, 0);
  const remainderPaise = expense.approvedAmountPaise - owedPaise;

  const [expenses, reimbursementsPayable, accountsPayable] = await Promise.all([
    ledgerByCode(workspaceId, "5000"),
    ledgerByCode(workspaceId, "2000"),
    ledgerByCode(workspaceId, "2010"),
  ]);

  const lines: JournalLineInput[] = [
    { ledgerAccountId: expenses.id, debitPaise: expense.approvedAmountPaise, creditPaise: 0 },
  ];
  if (owedPaise > 0) {
    lines.push({ ledgerAccountId: reimbursementsPayable.id, debitPaise: 0, creditPaise: owedPaise });
  }
  if (remainderPaise > 0) {
    lines.push({ ledgerAccountId: accountsPayable.id, debitPaise: 0, creditPaise: remainderPaise });
  }

  return postJournalEntry(actorId, workspaceId, {
    description: `Approved expense: ${expense.merchant ?? expense.description}`,
    sourceType: "EXPENSE_APPROVAL",
    sourceId: expenseId,
    lines,
  });
}
