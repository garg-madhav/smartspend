import { describe, expect, it } from "vitest";
import { assessCashExpense, estimateFarePaise, isRandomCheck } from "./verification";

const base = {
  expenseId: "exp1",
  claimedPaise: 20000,
  estimatedFarePaise: 15000,
  isCash: true,
  hasReceipt: false,
  isTravel: true,
  hasJourney: true,
  cashEvidenceThresholdPaise: 50000,
  submitterCashClaimsLast30Days: 1,
  submitterRoundAmountClaimsLast30Days: 0,
  possibleDuplicate: false,
  randomCheckPercent: 0,
};

describe("fare estimate", () => {
  it("base + per-km", () => {
    // ₹30 base + ₹15/km * 8km = ₹150
    expect(estimateFarePaise({ distanceMeters: 8000, basePaise: 3000, perKmPaise: 1500 })).toBe(15000);
  });
});

describe("cash assessment", () => {
  it("flags a ₹200 claim against a ₹150 estimate", () => {
    const flags = assessCashExpense(base);
    expect(flags.map((f) => f.type)).toContain("OVER_FARE_ESTIMATE");
  });

  it("does not flag non-cash expenses", () => {
    expect(assessCashExpense({ ...base, isCash: false })).toEqual([]);
  });

  it("flags vendor amount mismatch as high severity", () => {
    const flags = assessCashExpense({ ...base, vendorConfirmedPaise: 15000 });
    const mismatch = flags.find((f) => f.type === "VENDOR_AMOUNT_MISMATCH");
    expect(mismatch?.severity).toBe(3);
  });

  it("random check is deterministic", () => {
    expect(isRandomCheck("exp1", 100)).toBe(true);
    expect(isRandomCheck("exp1", 0)).toBe(false);
    expect(isRandomCheck("exp1", 10)).toBe(isRandomCheck("exp1", 10));
  });
});
