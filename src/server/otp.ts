import { db } from "@/lib/db";
import { generateOtp, hashOtp, otpCheck, OTP_TTL_MINUTES } from "@/lib/otp";
import { otpEmailHtml, resetEmailHtml, sendEmail } from "@/server/email";
import { HttpError } from "@/server/workspaces";

/** Create + email a fresh OTP. Rate limit: one code per email per 60 seconds. */
export async function sendOtp(email: string, purpose: "verify" | "reset" = "verify") {
  const clean = email.trim().toLowerCase();
  const recent = await db.emailOtp.findFirst({ where: { email: clean, purpose, createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent) throw new HttpError(429, "Please wait a minute before requesting another code.");
  const code = generateOtp();
  await db.emailOtp.create({ data: { email: clean, purpose, codeHash: hashOtp(clean, code), expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60_000) } });
  const { sent } = purpose === "reset"
    ? await sendEmail(clean, "Reset your SmartSpend password", resetEmailHtml(code))
    : await sendEmail(clean, "Your SmartSpend verification code", otpEmailHtml(code));
  // Dev only: ALLOW_DEV_OTP=true and no email provider -> show code for testing.
  // NEVER set ALLOW_DEV_OTP in production.
  const devCode = !sent && process.env.ALLOW_DEV_OTP === "true" ? code : undefined;
  return { sent, devCode };
}

export async function verifyOtp(email: string, code: string, purpose: "verify" | "reset" = "verify") {
  const clean = email.trim().toLowerCase();
  const row = await db.emailOtp.findFirst({ where: { email: clean, purpose }, orderBy: { createdAt: "desc" } });
  if (!row) throw new HttpError(400, "No code found. Request a new one.");
  const check = otpCheck({ codeHash: hashOtp(clean, code.trim()), storedHash: row.codeHash, expiresAt: row.expiresAt, attempts: row.attempts, usedAt: row.usedAt });
  if (!check.ok) {
    await db.emailOtp.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    throw new HttpError(400, check.message);
  }
  await db.emailOtp.update({ where: { id: row.id }, data: { usedAt: new Date() } });
  return true;
}
