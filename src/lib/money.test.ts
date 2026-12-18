import { describe, expect, it } from "vitest";
import {
  cashAdvanceRemainingPaise,
  formatINR,
  reimbursementDuePaise,
  rupeesToPaise,
} from "./money";

describe("money", () => {
  it("parses rupees to integer paise", () => {
    expect(rupeesToPaise("150")).toBe(15000);
    expect(rupeesToPaise("1,250.50")).toBe(125050);
    expect(() => rupeesToPaise("10.999")).toThrow();
  });

  it("formats paise as INR", () => {
    expect(formatINR(15000)).toContain("150");
  });

  it("reimbursement uses approved, not claimed, amount", () => {
    // Claimed ₹200, approved ₹150, paid personally, ₹50 already returned.
    expect(
      reimbursementDuePaise({
        approvedPaise: 15000,
        personallyPaidPaise: 20000,
        alreadyReimbursedPaise: 5000,
      }),
    ).toBe(10000);
  });

  it("tracks remaining cash from an advance", () => {
    // ₹5,000 advance, ₹3,200 spent, ₹1,800 returned -> settled.
    expect(
      cashAdvanceRemainingPaise({
        advancePaise: 500000,
        spentPaise: 320000,
        returnedPaise: 180000,
      }),
    ).toBe(0);
  });
});
