import { db } from "@/lib/db";
import { HttpError } from "@/server/workspaces";

/** Platform admin = SmartSpend owner. Set via ADMIN_EMAILS env (comma list)
 *  or the isPlatformAdmin flag in the database. Everyone else gets 404. */
export async function requirePlatformAdmin(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, isPlatformAdmin: true } });
  const envAdmins = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!user || (!user.isPlatformAdmin && !envAdmins.includes(user.email.toLowerCase()))) throw new HttpError(404, "Not found");
  return user;
}

export async function adminOverview(userId: string) {
  await requirePlatformAdmin(userId);
  const dayAgo = new Date(Date.now() - 86400000);
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const [users, verified, usersToday, usersWeek, workspaces, expenses, expensesWeek, claimed, recentUsers, recentWorkspaces] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { emailVerified: { not: null } } }),
    db.user.count({ where: { createdAt: { gt: dayAgo } } }),
    db.user.count({ where: { createdAt: { gt: weekAgo } } }),
    db.workspace.count(),
    db.expense.count(),
    db.expense.count({ where: { createdAt: { gt: weekAgo } } }),
    db.expense.aggregate({ _sum: { claimedAmountPaise: true, approvedAmountPaise: true } }),
    db.user.findMany({ orderBy: { createdAt: "desc" }, take: 10, select: { id: true, name: true, email: true, emailVerified: true, createdAt: true, _count: { select: { memberships: true } } } }),
    db.workspace.findMany({ orderBy: { createdAt: "desc" }, take: 10, select: { id: true, name: true, createdAt: true, _count: { select: { members: true, expenses: true } } } }),
  ]);
  return { users, verified, usersToday, usersWeek, workspaces, expenses, expensesWeek,
    claimedPaise: claimed._sum.claimedAmountPaise ?? 0, approvedPaise: claimed._sum.approvedAmountPaise ?? 0,
    recentUsers, recentWorkspaces };
}
