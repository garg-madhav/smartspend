/** Send email via Resend when RESEND_API_KEY is set.
 *  Without a key (local dev), the message is logged and, outside production,
 *  the OTP is returned so the flow can be tested. Never log OTPs in production. */
export async function sendEmail(to: string, subject: string, html: string): Promise<{ sent: boolean }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.log(`[email dev] to=${to} subject=${subject}`); return { sent: false }; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "SmartSpend <onboarding@resend.dev>", to, subject, html }),
  });
  if (!res.ok) throw new Error("Email could not be sent. Please try again.");
  return { sent: true };
}
export function otpEmailHtml(code: string): string {
  return `<div style="font-family:sans-serif;background:#050b14;color:#e2e8f0;padding:32px;border-radius:16px">
    <h1 style="color:#34d399">₹ SmartSpend</h1>
    <p>Your verification code is:</p>
    <p style="font-size:40px;font-weight:800;letter-spacing:8px;color:#fff">${code}</p>
    <p>It expires in 10 minutes. If you did not create a SmartSpend account, ignore this email.</p></div>`;
}
