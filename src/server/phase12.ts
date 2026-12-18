import { db } from "@/lib/db";
import { requireWorkspaceMember } from "@/server/workspaces";
import { pythonPost } from "@/server/python-api";
import { approvalReminders, duplicateSuspects, gstInputCredit, upiPayLink } from "@/lib/phase12";

/** Phase 12 insights: GST input credit, duplicate suspects, approval reminders.
 *  Python computes; TypeScript is the fallback. All are prompts, never accusations. */
export async function phase12Insights(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const expenses = await db.expense.findMany({
    where: { workspaceId },
    select: { id: true, status: true, gstPaise: true, submittedById: true, claimedAmountPaise: true, merchant: true, description: true, expenseDate: true, createdAt: true, submittedBy: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" }, take: 500,
  });
  const py = await pythonPost<{ count: number; total_gst_paise: number }>("/reports/gst-input-credit", {
    expenses: expenses.map((e) => ({ status: e.status, gst_paise: e.gstPaise })),
  });
  const gst = py ? { count: py.count, totalGstPaise: py.total_gst_paise } : gstInputCredit(expenses);
  const byId = new Map(expenses.map((e) => [e.id, e]));
  const dupPairs = duplicateSuspects(expenses).map((p) => ({ a: byId.get(p.a)!, b: byId.get(p.b)! })).filter((p) => p.a && p.b);
  const reminders = approvalReminders(expenses).map((r) => ({ ...r, expense: byId.get(r.id)! })).filter((r) => r.expense);
  return { gst, dupPairs, reminders };
}

export async function setMyUpiId(userId: string, upiId: string) {
  const clean = upiId.trim();
  if (clean && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(clean)) throw new Error("That does not look like a UPI ID (example: name@okhdfc)");
  return db.user.update({ where: { id: userId }, data: { upiId: clean || null }, select: { id: true, upiId: true } });
}

export async function upiLinkFor(userId: string, workspaceId: string, beneficiaryId: string, amountPaise: number, note: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const member = await db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId: beneficiaryId } } });
  if (!member) return null;
  const user = await db.user.findUnique({ where: { id: beneficiaryId }, select: { name: true, email: true, upiId: true } });
  if (!user?.upiId) return null;
  const py = await pythonPost<{ link: string }>("/upi/pay-link", { upi_id: user.upiId, name: user.name ?? user.email, amount_paise: amountPaise, note });
  return py?.link ?? upiPayLink(user.upiId, user.name ?? user.email, amountPaise, note);
}
