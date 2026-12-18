export const WORKSPACE_ROLES = [
  "OWNER",
  "ADMIN",
  "FINANCE_MANAGER",
  "APPROVER",
  "MEMBER",
  "VIEWER",
] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

/**
 * Permission checks run on the SERVER for every request.
 * The frontend hiding a button is never security.
 * Never trust a role or workspaceId sent by the client alone:
 * load the WorkspaceMember row for (userId, workspaceId) and check its role.
 */
const PERMISSIONS: Record<string, WorkspaceRole[]> = {
  "workspace:manage": ["OWNER", "ADMIN"],
  "member:invite": ["OWNER", "ADMIN"],
  "expense:create": ["OWNER", "ADMIN", "FINANCE_MANAGER", "APPROVER", "MEMBER"],
  "expense:approve": ["OWNER", "ADMIN", "FINANCE_MANAGER", "APPROVER"],
  "reimbursement:pay": ["OWNER", "ADMIN", "FINANCE_MANAGER"],
  "account:manage": ["OWNER", "ADMIN", "FINANCE_MANAGER"],
  "finance:manage": ["OWNER", "ADMIN", "FINANCE_MANAGER"],
  "report:view": ["OWNER", "ADMIN", "FINANCE_MANAGER", "APPROVER", "MEMBER", "VIEWER"],
};

export type Permission = keyof typeof PERMISSIONS;

export function can(role: WorkspaceRole, permission: Permission): boolean {
  return PERMISSIONS[permission]?.includes(role) ?? false;
}
