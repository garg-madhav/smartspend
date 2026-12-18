import { describe, expect, it } from "vitest";
import { parseExtractedReceipt } from "./receipt-extraction";

describe("receipt extraction parsing", () => {
  it("converts decimal strings to exact paise", () => {
    const r = parseExtractedReceipt({
      merchant: "Cafe Aroma",
      date: "2026-12-18",
      subtotal: "1000.00",
      tax: "50.00",
      total: "1050.00",
      currency: "INR",
      suggestedCategory: "Food",
    });
    expect(r.totalPaise).toBe(105000);
    expect(r.taxPaise).toBe(5000);
  });

  it("tolerates missing/garbled amounts (manual entry still possible)", () => {
    const r = parseExtractedReceipt({ merchant: null, total: "not-a-number" });
    expect(r.totalPaise).toBeUndefined();
  });

  it("rejects malformed model output", () => {
    expect(() => parseExtractedReceipt({ currency: "RUPEES" })).toThrow();
  });
});
