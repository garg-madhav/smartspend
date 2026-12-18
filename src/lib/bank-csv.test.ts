import { describe, expect, it } from "vitest";
import { bankRowDedupeKey, matchScore, parseBankCsv } from "./bank-csv";
import { budgetStatus } from "./budgets";

describe("bank CSV parsing", () => {
  it("parses debit/credit columns into signed paise", () => {
    const csv = [
      "Date,Narration,Debit,Credit,Balance,UTR",
      '01/12/2026,"UPI payment, auto fare",150.00,,4850.00,UTR123',
      "02/12/2026,Sponsor payment,,10000.00,14850.00,UTR124",
      "bad,row,,,,",
    ].join("\n");
    const { rows, skipped } = parseBankCsv(csv);
    expect(rows).toHaveLength(2);
    expect(skipped).toBe(1);
    expect(rows[0]).toMatchObject({ date: "2026-12-01", amountPaise: -15000, reference: "UTR123" });
    expect(rows[1].amountPaise).toBe(1000000);
  });

  it("dedupe key is stable for re-imports", () => {
    const row = { date: "2026-12-01", description: "UPI auto", amountPaise: -15000 };
    expect(bankRowDedupeKey(row)).toBe(bankRowDedupeKey({ ...row }));
  });

  it("match requires exact amount within 7 days", () => {
    const bank = { amountPaise: -15000, date: new Date("2026-12-02") };
    expect(matchScore(bank, { amountPaise: 15000, date: new Date("2026-12-01") })).toBe(90);
    expect(matchScore(bank, { amountPaise: 20000, date: new Date("2026-12-01") })).toBe(0);
    expect(matchScore(bank, { amountPaise: 15000, date: new Date("2026-11-01") })).toBe(0);
  });
});

describe("budget status", () => {
  it("warns at 80% and flags over-budget", () => {
    expect(budgetStatus(100000, 50000).level).toBe("OK");
    expect(budgetStatus(100000, 85000).level).toBe("WARNING");
    expect(budgetStatus(100000, 120000)).toMatchObject({ level: "OVER", remainingPaise: -20000 });
  });
});
