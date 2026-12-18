import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { sendOtp, verifyOtp } from "@/server/otp";
import { HttpError } from "@/server/workspaces";

/**
 * Forgot-password via email OTP (purpose "reset", separate from the
 * account-verification OTP). Same rules: 6 digits, 10-minute life,
 * max 5 wrong tries, single use, 1 code per minute, stored only as hash.
 *
 * requestPasswordReset always answers the same way whether or not the
 * email has an account, so nobody can probe which emails are registered.
 */
export async function requestPasswordReset(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return { sent: true, devCode: undefined as string | undefined };
  try {
    const result = await sendOtp(email, "reset");
    return { sent: true, devCode: result.devCode };
  } catch {
    // Rate-limited or email hiccup: keep the answer generic. The user can
    // tap Resend after a minute.
    return { sent: true, devCode: undefined as string | undefined };
  }
}

export async function resetPassword(emailRaw: string, code: string, newPassword: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new HttpError(400, "Invalid code. Please check and try again.");
  // Throws with a clear message for wrong/expired/used codes.
  await verifyOtp(email, code, "reset");
  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(newPassword, 12),
      // Receiving the code proves they own the inbox.
      emailVerified: user.emailVerified ?? new Date(),
    },
  });
  // Kill any other unused reset codes for this email.
  await db.emailOtp.updateMany({
    where: { email, purpose: "reset", usedAt: null },
    data: { usedAt: new Date() },
  });
  return { reset: true };
}
