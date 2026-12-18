/** Send email via Brevo (preferred, free, delivers to anyone with a verified
 *  sender) or Resend when the matching API key is set. Without any key
 *  (local dev), the message is logged and the OTP flow can be tested with
 *  ALLOW_DEV_OTP. Never log OTPs in production. */

function parseFrom(value: string | undefined): { name: string; email: string } {
  const fallback = { name: "SmartSpend", email: "onboarding@resend.dev" };
  if (!value) return fallback;
  const match = value.match(/^\s*(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  if (match) return { name: match[1] || "SmartSpend", email: match[2] };
  if (/^[^<>\s]+@[^<>\s]+$/.test(value.trim())) return { name: "SmartSpend", email: value.trim() };
  return fallback;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY);
}

export async function sendEmail(to: string, subject: string, html: string): Promise<{ sent: boolean }> {
  const from = parseFrom(process.env.EMAIL_FROM);

  const brevoKey = process.env.BREVO_API_KEY;
  if (brevoKey) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": brevoKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: from, to: [{ email: to }], subject, htmlContent: html }),
    });
    if (!res.ok) throw new Error("Email could not be sent. Please try again.");
    return { sent: true };
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${from.name} <${from.email}>`, to, subject, html }),
    });
    if (!res.ok) throw new Error("Email could not be sent. Please try again.");
    return { sent: true };
  }

  console.log(`[email dev] to=${to} subject=${subject}`);
  return { sent: false };
}

export function otpEmailHtml(code: string): string {
  return `<div style="font-family:sans-serif;background:#050b14;color:#e2e8f0;padding:32px;border-radius:16px">
    <h1 style="color:#34d399">₹ SmartSpend</h1>
    <p>Your verification code is:</p>
    <p style="font-size:40px;font-weight:800;letter-spacing:8px;color:#fff">${code}</p>
    <p>It expires in 10 minutes. If you did not create a SmartSpend account, ignore this email.</p></div>`;
}

export function resetEmailHtml(code: string): string {
  return `<div style="font-family:sans-serif;background:#050b14;color:#e2e8f0;padding:32px;border-radius:16px">
    <h1 style="color:#34d399">₹ SmartSpend</h1>
    <p>Your password reset code is:</p>
    <p style="font-size:40px;font-weight:800;letter-spacing:8px;color:#fff">${code}</p>
    <p>It expires in 10 minutes. If you did not ask to reset your SmartSpend password, ignore this email — your password stays unchanged.</p></div>`;
}
