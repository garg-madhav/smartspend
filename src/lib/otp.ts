import { createHash, randomInt } from "crypto";
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export function generateOtp(): string { return String(randomInt(0, 1_000_000)).padStart(6, "0"); }
export function hashOtp(email: string, code: string): string {
  return createHash("sha256").update(`${email.toLowerCase()}:${code}`).digest("hex");
}
export function otpCheck(input: { codeHash: string; storedHash: string; expiresAt: Date; attempts: number; usedAt: Date | null; now?: Date }): { ok: boolean; message: string } {
  const now = input.now ?? new Date();
  if (input.usedAt) return { ok: false, message: "This code was already used. Request a new one." };
  if (now > input.expiresAt) return { ok: false, message: "This code has expired. Request a new one." };
  if (input.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, message: "Too many wrong tries. Request a new code." };
  if (input.codeHash !== input.storedHash) return { ok: false, message: "Wrong code. Please check and try again." };
  return { ok: true, message: "Verified" };
}
