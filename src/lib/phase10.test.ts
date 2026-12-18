import { describe, expect, it } from "vitest";
import { equalShares, isOverPolicyLimit, nextRunDate, settleUpBalances } from "./phase10";

describe("equalShares", () => {
  it("splits exactly with remainder paise distributed", () => {
    expect(equalShares(100000, 3)).toEqual([33334, 33333, 33333]);
    expect(equalShares(125000, 2)).toEqual([62500, 62500]);
    expect(equalShares(100, 0)).toEqual([]);
  });
});

describe("settleUpBalances", () => {
  it("computes who owes whom, ignoring settled and self shares", () => {
    const balances = settleUpBalances([
      { payerId: "arjun", userId: "madhav", sharePaise: 62500, status: "OPEN" },
      { payerId: "arjun", userId: "arjun", sharePaise: 62500, status: "OPEN" },
      { payerId: "madhav", userId: "arjun", sharePaise: 10000, status: "OPEN" },
      { payerId: "arjun", userId: "madhav", sharePaise: 5000, status: "SETTLED" },
    ]);
    expect(balances[0]).toMatchObject({ userId: "arjun", netPaise: 52500 });
    expect(balances[1]).toMatchObject({ userId: "madhav", netPaise: -52500 });
  });
});

describe("nextRunDate", () => {
  it("advances weekly, monthly and yearly", () => {
    const start = new Date("2026-12-18T00:00:00Z");
    expect(nextRunDate(start, "WEEKLY").toISOString().slice(0, 10)).toBe("2026-12-25");
    expect(nextRunDate(start, "MONTHLY").toISOString().slice(0, 10)).toBe("2027-01-18");
    expect(nextRunDate(start, "YEARLY").toISOString().slice(0, 10)).toBe("2027-12-18");
  });
});

describe("isOverPolicyLimit", () => {
  it("flags only claims above a set limit", () => {
    expect(isOverPolicyLimit(60000, 50000)).toBe(true);
    expect(isOverPolicyLimit(50000, 50000)).toBe(false);
    expect(isOverPolicyLimit(60000, null)).toBe(false);
  });
});
