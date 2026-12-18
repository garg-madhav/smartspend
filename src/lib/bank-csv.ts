import { rupeesToPaise } from "./money";

/**
 * Bank statement CSV parsing. Indian bank exports vary, so headers are
 * matched flexibly: Date | Description/Narration/Particulars |
 * Debit/Withdrawal | Credit/Deposit | Amount | Balance | Reference/UTR.
 * Amounts become signed integer paise (credit +, debit -).
 */
export type ParsedBankRow = {
  date: string; // ISO yyyy-mm-dd
  description: string;
  amountPaise: number;
  balancePaise?: number;
  reference?: string;
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseAmountToPaise(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[₹,\s]/g, "").replace(/Dr\.?$/i, "").replace(/Cr\.?$/i, "");
  if (!cleaned || cleaned === "-") return null;
  const negative = cleaned.startsWith("(") && cleaned.endsWith(")");
  const value = rupeesToPaise(cleaned.replace(/[()]/g, "").replace(/^-/, ""));
  return negative || cleaned.startsWith("-") ? -value : value;
}

function parseDate(raw: string): string | null {
  const value = raw.trim();
  let match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (match) {
    const year = match[3].length === 2 ? `20${match[3]}` : match[3];
    return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  }
  return null;
}

export function parseBankCsv(csv: string): { rows: ParsedBankRow[]; skipped: number } {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { rows: [], skipped: 0 };

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const find = (...names: string[]) =>
    header.findIndex((h) => names.some((n) => h.includes(n)));

  const dateIdx = find("date");
  const descIdx = find("description", "narration", "particular", "details");
  const debitIdx = find("debit", "withdrawal");
  const creditIdx = find("credit", "deposit");
  const amountIdx = find("amount");
  const balanceIdx = find("balance");
  const refIdx = find("reference", "utr", "cheque", "ref");

  if (dateIdx === -1 || descIdx === -1 || (debitIdx === -1 && creditIdx === -1 && amountIdx === -1)) {
    throw new Error(
      "Could not recognise statement columns. Expected Date, Description and Debit/Credit (or Amount).",
    );
  }

  const rows: ParsedBankRow[] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const date = parseDate(cells[dateIdx] ?? "");
    const description = cells[descIdx] ?? "";
    let amountPaise: number | null = null;
    if (debitIdx !== -1 || creditIdx !== -1) {
      const debit = parseAmountToPaise(cells[debitIdx]);
      const credit = parseAmountToPaise(cells[creditIdx]);
      if (credit) amountPaise = Math.abs(credit);
      else if (debit) amountPaise = -Math.abs(debit);
    } else {
      amountPaise = parseAmountToPaise(cells[amountIdx]);
    }
    if (!date || !description || amountPaise === null || amountPaise === 0) {
      skipped++;
      continue;
    }
    rows.push({
      date,
      description,
      amountPaise,
      balancePaise: balanceIdx !== -1 ? parseAmountToPaise(cells[balanceIdx]) ?? undefined : undefined,
      reference: refIdx !== -1 ? cells[refIdx] || undefined : undefined,
    });
  }
  return { rows, skipped };
}

/** Stable identity for a bank row, so re-importing a statement dedupes. */
export function bankRowDedupeKey(row: ParsedBankRow): string {
  return [row.date, row.amountPaise, row.description.toLowerCase().trim(), row.reference ?? ""].join("|");
}

/**
 * Score a possible match between a bank row and a ledger/expense amount.
 * Exact amount is required; closer dates score higher.
 */
export function matchScore(
  bank: { amountPaise: number; date: Date },
  candidate: { amountPaise: number; date: Date },
): number {
  if (Math.abs(bank.amountPaise) !== Math.abs(candidate.amountPaise)) return 0;
  const days = Math.abs(bank.date.getTime() - candidate.date.getTime()) / 86_400_000;
  if (days > 7) return 0;
  return 100 - Math.round(days * 10);
}
