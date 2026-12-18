import { describe, expect, it } from "vitest";
import {
  advanceRemainingPaise,
  reimbursementShares,
  reimbursementStatus,
} from "./reimbursements";

describe("reimbursement shares", () => {
  it("caps at approved amount for a single payer", () => {
    expect(
      reimbursementShares({
        claimedPaise: 20000,
        approvedPaise: 15000,
        allocations: [{ source: "PERSONAL", payerUserId: "arjun", amountPaise: 20000 }],
      }),
    ).toEqual([{ beneficiaryUserId: "arjun", amountPaise: 15000 }]);
  });

  it("shares proportionally with workspace funding", () => {
    expect(
      reimbursementShares({
        claimedPaise: 100000,
        approvedPaise: 80000,
        allocations: [
          { source: "PERSONAL", payerUserId: "meera", amountPaise: 60000 },
          { source: "WORKSPACE", payerUserId: null, amountPaise: 40000 },
        ],
      }),
    ).toEqual([{ beneficiaryUserId: "meera", amountPaise: 48000 }]);
  });

  it("splits between multiple payers and sums exactly", () => {
    const shares = reimbursementShares({
      claimedPaise: 30000,
      approvedPaise: 10000,
      allocations: [
        { source: "PERSONAL", payerUserId: "a", amountPaise: 10000 },
        { source: "PERSONAL", payerUserId: "b", amountPaise: 20000 },
      ],
    });
    expect(shares.reduce((s, x) => s + x.amountPaise, 0)).toBe(10000);
  });

  it("nothing owed when workspace paid everything or rejected", () => {
    expect(
      reimbursementShares({
        claimedPaise: 10000,
        approvedPaise: 10000,
        allocations: [{ source: "WORKSPACE", payerUserId: null, amountPaise: 10000 }],
      }),
    ).toEqual([]);
  });
});

describe("status + advance remaining", () => {
  it("tracks partial reimbursement", () => {
    expect(reimbursementStatus(15000, 0)).toBe("PENDING");
    expect(reimbursementStatus(15000, 5000)).toBe("PARTIALLY_PAID");
    expect(reimbursementStatus(15000, 15000)).toBe("PAID");
  });

  it("only confirmed settlements reduce remaining cash", () => {
    expect(
      advanceRemainingPaise({
        advancePaise: 500000,
        settlements: [
          { amountPaise: 320000, status: "CONFIRMED" },
          { amountPaise: 180000, status: "PENDING_CONFIRMATION" },
        ],
      }),
    ).toBe(180000);
  });
});
