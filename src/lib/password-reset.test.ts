import { describe, expect, it } from "vitest";
import { forgotPasswordSchema, resetPasswordSchema } from "./validation";

describe("forgot-password validation", () => {
  it("accepts a normal email and normalises it", () => {
    const parsed = forgotPasswordSchema.parse({ email: "  Arjun@Example.IN " });
    expect(parsed.email).toBe("arjun@example.in");
  });
  it("rejects a bad email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
  });
  it("accepts 6-digit code + 8+ character new password", () => {
    const parsed = resetPasswordSchema.parse({
      email: "a@b.in",
      code: "123456",
      newPassword: "new-secret-1",
    });
    expect(parsed.code).toBe("123456");
  });
  it("rejects short codes and short passwords", () => {
    expect(
      resetPasswordSchema.safeParse({ email: "a@b.in", code: "12345", newPassword: "new-secret-1" }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ email: "a@b.in", code: "123456", newPassword: "short" }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ email: "a@b.in", code: "12ab56", newPassword: "new-secret-1" }).success,
    ).toBe(false);
  });
});
