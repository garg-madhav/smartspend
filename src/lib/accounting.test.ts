import { describe, expect, it } from "vitest";
import { ledgerBalancePaise, validateJournal } from "./accounting";

describe("journal validation", () => {
  it("accepts a balanced entry (income into bank)", () => {
    expect(
      validateJournal([
        { ledgerAccountId: "bank", debitPaise: 500000, creditPaise: 0 },
        { ledgerAccountId: "income", debitPaise: 0, creditPaise: 500000 },
      ]),
    ).toEqual({ ok: true, totalPaise: 500000 });
  });

  it("rejects unbalanced, single-line and both-sided lines", () => {
    expect(
      validateJournal([
        { ledgerAccountId: "a", debitPaise: 100, creditPaise: 0 },
        { ledgerAccountId: "b", debitPaise: 0, creditPaise: 99 },
      ]).ok,
    ).toBe(false);
    expect(validateJournal([{ ledgerAccountId: "a", debitPaise: 100, creditPaise: 0 }]).ok).toBe(false);
    expect(
      validateJournal([
        { ledgerAccountId: "a", debitPaise: 100, creditPaise: 100 },
        { ledgerAccountId: "b", debitPaise: 0, creditPaise: 100 },
      ]).ok,
    ).toBe(false);
  });
});

describe("ledger balances", () => {
  it("uses normal-balance signs", () => {
    expect(ledgerBalancePaise("ASSET", { debitPaise: 500000, creditPaise: 150000 })).toBe(350000);
    expect(ledgerBalancePaise("LIABILITY", { debitPaise: 50000, creditPaise: 150000 })).toBe(100000);
    expect(ledgerBalancePaise("INCOME", { debitPaise: 0, creditPaise: 500000 })).toBe(500000);
  });
});
