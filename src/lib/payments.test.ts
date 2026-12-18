import { describe, expect, it } from "vitest";
import { approvalStatus, personallyPaidPaise, validateAllocations } from "./payments";

describe("approval status", () => {
  it("distinguishes full, partial and rejected", () => {
    expect(approvalStatus(20000, 20000)).toBe("APPROVED");
    expect(approvalStatus(20000, 15000)).toBe("PARTIALLY_APPROVED"); // claim ₹200, approve ₹150
    expect(approvalStatus(20000, 0)).toBe("REJECTED");
  });
});

describe("allocations", () => {
  it("allows mixed payments up to the claimed amount", () => {
    expect(
      validateAllocations({
        claimedPaise: 100000,
        alreadyAllocatedPaise: 0,
        newAllocationPaise: [60000, 40000],
      }),
    ).toEqual({ ok: true, totalAllocatedPaise: 100000 });
  });

  it("rejects over-allocation and non-positive amounts", () => {
    expect(
      validateAllocations({
        claimedPaise: 100000,
        alreadyAllocatedPaise: 90000,
        newAllocationPaise: [20000],
      }).ok,
    ).toBe(false);
    expect(
      validateAllocations({
        claimedPaise: 100000,
        alreadyAllocatedPaise: 0,
        newAllocationPaise: [0],
      }).ok,
    ).toBe(false);
  });

  it("sums only that member's personal payments", () => {
    const allocations = [
      { source: "PERSONAL", payerUserId: "meera", amountPaise: 60000 },
      { source: "PERSONAL", payerUserId: "arjun", amountPaise: 30000 },
      { source: "WORKSPACE", payerUserId: null, amountPaise: 10000 },
    ];
    expect(personallyPaidPaise(allocations, "meera")).toBe(60000);
  });
});
