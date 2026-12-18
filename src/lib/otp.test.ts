import { describe, expect, it } from "vitest";
import { generateOtp, hashOtp, otpCheck } from "./otp";
describe("email OTP", () => {
  it("generates 6-digit codes and hashes with email", () => {
    expect(generateOtp()).toMatch(/^\d{6}$/);
    expect(hashOtp("a@b.in", "123456")).not.toBe(hashOtp("c@d.in", "123456"));
  });
  it("enforces expiry, attempts, single use", () => {
    const base = { codeHash: "h", storedHash: "h", expiresAt: new Date(Date.now() + 60000), attempts: 0, usedAt: null };
    expect(otpCheck(base).ok).toBe(true);
    expect(otpCheck({ ...base, codeHash: "x" }).ok).toBe(false);
    expect(otpCheck({ ...base, expiresAt: new Date(Date.now() - 1000) }).ok).toBe(false);
    expect(otpCheck({ ...base, attempts: 5 }).ok).toBe(false);
    expect(otpCheck({ ...base, usedAt: new Date() }).ok).toBe(false);
  });
});
