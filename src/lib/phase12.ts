// Phase 12 real-world helpers (TypeScript fallback; Python is the source of truth).
export function upiPayLink(upiId: string, name: string, amountPaise: number, note: string): string {
  const rupees = `${Math.floor(amountPaise / 100)}.${String(amountPaise % 100).padStart(2, "0")}`;
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(name)}&am=${rupees}&cu=INR&tn=${encodeURIComponent(note)}`;
}
export function gstInputCredit(rows: { status: string; gstPaise: number | null }[]) {
  const ok = rows.filter((r) => (r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED") && r.gstPaise);
  return { count: ok.length, totalGstPaise: ok.reduce((s, r) => s + (r.gstPaise ?? 0), 0) };
}
export type DupRow = { id: string; submittedById: string; claimedAmountPaise: number; merchant: string | null; expenseDate: Date };
export function duplicateSuspects(rows: DupRow[]): { a: string; b: string }[] {
  const out: { a: string; b: string }[] = [];
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j];
    if (a.submittedById === b.submittedById && a.claimedAmountPaise === b.claimedAmountPaise
      && (a.merchant ?? "").trim() && (a.merchant ?? "").trim().toLowerCase() === (b.merchant ?? "").trim().toLowerCase()
      && Math.abs(a.expenseDate.getTime() - b.expenseDate.getTime()) <= 7 * 86400000) out.push({ a: a.id, b: b.id });
  }
  return out;
}
export function approvalReminders(rows: { id: string; status: string; createdAt: Date }[], now = new Date(), staleDays = 3) {
  return rows.filter((r) => r.status === "PENDING" && now.getTime() - r.createdAt.getTime() >= staleDays * 86400000)
    .map((r) => ({ id: r.id, daysWaiting: Math.floor((now.getTime() - r.createdAt.getTime()) / 86400000) }));
}
