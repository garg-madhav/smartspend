import { describe, expect, it } from "vitest";
import { approvalReminders, duplicateSuspects, gstInputCredit, upiPayLink } from "./phase12";
describe("phase 12", () => {
  it("builds UPI pay link with exact rupees", () => {
    expect(upiPayLink("arjun@okhdfc", "Arjun", 15000, "Auto fare")).toContain("am=150.00");
    expect(upiPayLink("a@b", "A", 12345, "x")).toContain("am=123.45");
  });
  it("GST credit counts approved only", () => {
    expect(gstInputCredit([{ status: "APPROVED", gstPaise: 18000 }, { status: "PENDING", gstPaise: 9000 }]))
      .toEqual({ count: 1, totalGstPaise: 18000 });
  });
  it("finds duplicate suspects within 7 days", () => {
    const d = new Date("2026-12-01");
    const rows = [
      { id: "a", submittedById: "u", claimedAmountPaise: 125000, merchant: "Canteen", expenseDate: d },
      { id: "b", submittedById: "u", claimedAmountPaise: 125000, merchant: "canteen", expenseDate: new Date("2026-12-03") },
      { id: "c", submittedById: "u", claimedAmountPaise: 125000, merchant: "Canteen", expenseDate: new Date("2027-01-15") },
    ];
    expect(duplicateSuspects(rows)).toEqual([{ a: "a", b: "b" }]);
  });
  it("reminds about stale pending approvals", () => {
    const rows = [{ id: "old", status: "PENDING", createdAt: new Date("2026-12-01") }, { id: "ok", status: "APPROVED", createdAt: new Date("2026-12-01") }];
    expect(approvalReminders(rows, new Date("2026-12-11"))).toEqual([{ id: "old", daysWaiting: 10 }]);
  });
});
