import { describe, expect, it } from "vitest";
import { duesSummary, dueStatus, eventSummary, sponsorshipStatus } from "./college";

describe("sponsorshipStatus", () => {
  it("tracks promised vs received", () => {
    expect(sponsorshipStatus(5000000, 0)).toBe("PROMISED");
    expect(sponsorshipStatus(5000000, 2000000)).toBe("PARTIALLY_RECEIVED");
    expect(sponsorshipStatus(5000000, 5000000)).toBe("RECEIVED");
  });
});

describe("dueStatus", () => {
  it("tracks pending, partial, paid and waived", () => {
    expect(dueStatus(50000, 0)).toBe("PENDING");
    expect(dueStatus(50000, 20000)).toBe("PARTIALLY_PAID");
    expect(dueStatus(50000, 50000)).toBe("PAID");
    expect(dueStatus(50000, 0, true)).toBe("WAIVED");
  });
});

describe("eventSummary", () => {
  it("computes fest P&L from approved spend and received sponsorship", () => {
    const s = eventSummary({
      budgetPaise: 10000000, // ₹1,00,000
      expenses: [
        { status: "APPROVED", claimedAmountPaise: 3000000, approvedAmountPaise: 2800000 },
        { status: "PENDING", claimedAmountPaise: 500000, approvedAmountPaise: null },
      ],
      sponsorships: [{ promisedPaise: 5000000, receivedPaise: 3000000 }],
    });
    expect(s.approvedSpendPaise).toBe(2800000);
    expect(s.pendingSpendPaise).toBe(500000);
    expect(s.netPaise).toBe(200000);
    expect(s.budgetUsedPercent).toBe(28);
    expect(s.overBudget).toBe(false);
  });
});

describe("duesSummary", () => {
  it("summarises collection ignoring waived dues", () => {
    const s = duesSummary([
      { amountPaise: 50000, paidPaise: 50000, status: "PAID" },
      { amountPaise: 50000, paidPaise: 20000, status: "PARTIALLY_PAID" },
      { amountPaise: 50000, paidPaise: 0, status: "WAIVED" },
    ]);
    expect(s).toEqual({ totalDuePaise: 100000, collectedPaise: 70000, pendingMembers: 1, paidMembers: 1 });
  });
});
