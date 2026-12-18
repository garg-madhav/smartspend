import { describe, expect, it } from "vitest";
import { categoryShares, monthlyTotals, toCsv } from "./reports";

describe("reports", () => {
  it("buckets approved amounts by month", () => {
    const now = new Date("2026-12-18T00:00:00");
    const totals = monthlyTotals(
      [
        { date: new Date("2026-12-01"), amountPaise: 15000 },
        { date: new Date("2026-12-10"), amountPaise: 5000 },
        { date: new Date("2026-11-15"), amountPaise: 10000 },
        { date: new Date("2025-01-01"), amountPaise: 99999 },
      ],
      6,
      now,
    );
    expect(totals).toHaveLength(6);
    expect(totals[5]).toMatchObject({ month: "2026-12", totalPaise: 20000 });
    expect(totals[4]).toMatchObject({ month: "2026-11", totalPaise: 10000 });
  });

  it("computes category shares sorted desc", () => {
    const shares = categoryShares([
      { category: "Travel", amountPaise: 30000 },
      { category: "Food", amountPaise: 10000 },
      { category: "Travel", amountPaise: 10000 },
    ]);
    expect(shares[0]).toEqual({ category: "Travel", totalPaise: 40000, percent: 80 });
    expect(shares[1].percent).toBe(20);
  });

  it("escapes CSV cells", () => {
    expect(toCsv(["a", "b"], [['x,"y"', 1]])).toBe('a,b\n"x,""y""",1');
  });
});
