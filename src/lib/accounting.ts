/** Pure double-entry rules. Every journal entry must balance. */

export type JournalLineInput = {
  ledgerAccountId: string;
  debitPaise: number;
  creditPaise: number;
  memo?: string;
};

export function validateJournal(lines: JournalLineInput[]):
  | { ok: true; totalPaise: number }
  | { ok: false; error: string } {
  if (lines.length < 2) return { ok: false, error: "A journal entry needs at least two lines" };
  for (const line of lines) {
    const { debitPaise: d, creditPaise: c } = line;
    if (!Number.isSafeInteger(d) || !Number.isSafeInteger(c) || d < 0 || c < 0) {
      return { ok: false, error: "Journal amounts must be non-negative integer paise" };
    }
    if ((d === 0) === (c === 0)) {
      return { ok: false, error: "Each line must be either a debit or a credit, not both/neither" };
    }
  }
  const debits = lines.reduce((s, l) => s + l.debitPaise, 0);
  const credits = lines.reduce((s, l) => s + l.creditPaise, 0);
  if (debits !== credits) {
    return { ok: false, error: `Journal does not balance: debits ${debits} != credits ${credits}` };
  }
  if (debits === 0) return { ok: false, error: "Journal amount cannot be zero" };
  return { ok: true, totalPaise: debits };
}

/**
 * Balance with normal-balance sign: assets/expenses are debit-normal,
 * liabilities/equity/income are credit-normal.
 */
export function ledgerBalancePaise(
  type: string,
  totals: { debitPaise: number; creditPaise: number },
): number {
  return type === "ASSET" || type === "EXPENSE"
    ? totals.debitPaise - totals.creditPaise
    : totals.creditPaise - totals.debitPaise;
}

export const DEFAULT_CHART_OF_ACCOUNTS = [
  { code: "1000", name: "Cash", type: "ASSET" },
  { code: "1010", name: "Bank", type: "ASSET" },
  { code: "1020", name: "Wallet", type: "ASSET" },
  { code: "1100", name: "Cash Advances Receivable", type: "ASSET" },
  { code: "2000", name: "Reimbursements Payable", type: "LIABILITY" },
  { code: "2010", name: "Accounts Payable", type: "LIABILITY" },
  { code: "2100", name: "Card Payable", type: "LIABILITY" },
  { code: "3000", name: "Owner Equity", type: "EQUITY" },
  { code: "4000", name: "Income", type: "INCOME" },
  { code: "5000", name: "Operating Expenses", type: "EXPENSE" },
] as const;
