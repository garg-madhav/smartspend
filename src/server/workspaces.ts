import { db } from "@/lib/db";
import { can, type Permission, type WorkspaceRole } from "@/lib/permissions";
import { slugify } from "@/lib/slug";
import { generateToken, hashToken } from "@/lib/tokens";

/** Error with an HTTP status, so API routes can respond correctly. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * THE tenant-isolation guard. Every workspace-scoped operation must call this.
 * It loads membership from the database — a role/workspaceId from the client
 * is never trusted on its own.
 */
export async function requireWorkspaceMember(
  userId: string,
  workspaceId: string,
  permission?: Permission,
) {
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: true },
  });
  // 404 (not 403) for non-members: don't reveal that the workspace exists.
  if (!member) throw new HttpError(404, "Workspace not found");
  if (permission && !can(member.role, permission)) {
    throw new HttpError(403, "You do not have permission to do this");
  }
  return member;
}

export async function listMyWorkspaces(userId: string) {
  return db.workspaceMember.findMany({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
}

/** Create workspace + owner membership + settings + audit log, atomically. */
export async function createWorkspace(userId: string, name: string, currency = "INR") {
  const base = slugify(name);
  let slug = base;
  for (let i = 2; await db.workspace.findUnique({ where: { slug } }); i++) {
    slug = `${base}-${i}`;
  }

  return db.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: { name, slug, currency, ownerId: userId },
    });
    await tx.workspaceMember.create({
      data: { workspaceId: workspace.id, userId, role: "OWNER" },
    });
    await tx.workspaceSettings.create({ data: { workspaceId: workspace.id } });
    await tx.ledgerAccount.createMany({
      data: [
        { code: "1000", name: "Cash", type: "ASSET" },
        { code: "1010", name: "Bank", type: "ASSET" },
        { code: "1020", name: "Wallet", type: "ASSET" },
        { code: "1100", name: "Cash Advances Receivable", type: "ASSET" },
        { code: "2000", name: "Reimbursements Payable", type: "LIABILITY" },
        { code: "2010", name: "Accounts Payable", type: "LIABILITY" },
        { code: "2100", name: "Card Payable", type: "LIABILITY" },
        { code: "3000", name: "Owner Equity", type: "EQUITY" },
        { code: "4000", name: "Income", type: "INCOME" },
        { code: "5000", name: "Operating Expenses", type: "EXPENSE" },
      ].map((a) => ({ workspaceId: workspace.id, ...a, type: a.type as never })),
    });
    await tx.category.createMany({
      data: ["Travel", "Food", "Equipment", "Software", "Venue", "Printing", "Other"].map(
        (name) => ({ workspaceId: workspace.id, name }),
      ),
    });
    await tx.auditLog.create({
      data: {
        workspaceId: workspace.id,
        actorId: userId,
        action: "workspace.created",
        entityType: "Workspace",
        entityId: workspace.id,
      },
    });
    return workspace;
  });
}

/**
 * Invite by email. Returns the raw token ONCE (to email as a link);
 * only its hash is stored. Email sending is added in a later phase —
 * for now the inviter copies the link.
 */
export async function inviteMember(
  actorId: string,
  workspaceId: string,
  email: string,
  role: Exclude<WorkspaceRole, "OWNER">,
) {
  await requireWorkspaceMember(actorId, workspaceId, "member:invite");

  const existingUser = await db.user.findUnique({ where: { email } });
  if (existingUser) {
    const already = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: existingUser.id } },
    });
    if (already) throw new HttpError(409, "That user is already a member");
  }

  const token = generateToken();
  const invitation = await db.workspaceInvitation.upsert({
    where: { workspaceId_email: { workspaceId, email } },
    update: {
      role,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      acceptedAt: null,
    },
    create: {
      workspaceId,
      email,
      role,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await db.auditLog.create({
    data: {
      workspaceId,
      actorId,
      action: "workspace.member_invited",
      entityType: "WorkspaceInvitation",
      entityId: invitation.id,
      metadata: { email, role },
    },
  });

  return { invitation, token };
}

/** Accept an invitation. The logged-in user's email must match the invite. */
export async function acceptInvitation(userId: string, userEmail: string, token: string) {
  const invitation = await db.workspaceInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!invitation || invitation.acceptedAt) {
    throw new HttpError(404, "Invitation not found or already used");
  }
  if (invitation.expiresAt < new Date()) throw new HttpError(410, "Invitation expired");
  if (invitation.email !== userEmail.toLowerCase()) {
    throw new HttpError(403, "This invitation was sent to a different email");
  }

  return db.$transaction(async (tx) => {
    const member = await tx.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: invitation.workspaceId, userId } },
      update: {},
      create: { workspaceId: invitation.workspaceId, userId, role: invitation.role },
    });
    await tx.workspaceInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        workspaceId: invitation.workspaceId,
        actorId: userId,
        action: "workspace.invitation_accepted",
        entityType: "WorkspaceMember",
        entityId: member.id,
      },
    });
    return member;
  });
}

/** Change a member's role. Protects the last owner; only owners grant OWNER. */
export async function updateMemberRole(
  actorId: string,
  workspaceId: string,
  memberId: string,
  role: WorkspaceRole,
) {
  const actor = await requireWorkspaceMember(actorId, workspaceId, "workspace:manage");
  if (role === "OWNER" && actor.role !== "OWNER") {
    throw new HttpError(403, "Only an owner can grant the Owner role");
  }

  const target = await db.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
  });
  if (!target) throw new HttpError(404, "Member not found");

  if (target.role === "OWNER" && role !== "OWNER") {
    const owners = await db.workspaceMember.count({
      where: { workspaceId, role: "OWNER" },
    });
    if (owners <= 1) throw new HttpError(409, "A workspace must keep at least one owner");
  }

  const updated = await db.workspaceMember.update({
    where: { id: memberId },
    data: { role },
  });
  await db.auditLog.create({
    data: {
      workspaceId,
      actorId,
      action: "workspace.member_role_changed",
      entityType: "WorkspaceMember",
      entityId: memberId,
      metadata: { from: target.role, to: role },
    },
  });
  return updated;
}
