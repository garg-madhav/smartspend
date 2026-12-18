import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { HttpError, requireWorkspaceMember } from "@/server/workspaces";
import { InviteMemberForm } from "@/components/workspace-forms";

export const dynamic = "force-dynamic";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;

  let membership;
  try {
    membership = await requireWorkspaceMember(session.user.id, workspaceId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }

  const members = await db.workspaceMember.findMany({
    where: { workspaceId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold">{membership.workspace.name}</h1>
      <p className="mt-1 text-slate-600">
        Your role: {membership.role.replaceAll("_", " ")} · Currency: {membership.workspace.currency}
      </p>

      <p className="mt-4">
        <a
          href={`/dashboard/${workspaceId}/expenses`}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white"
        >
          View expenses
        </a>{" "}
        <a
          href={`/dashboard/${workspaceId}/finance`}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
        >
          Reimbursements & advances
        </a>{" "}
        <a
          href={`/dashboard/${workspaceId}/accounts`}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
        >
          Accounts & ledger
        </a>
      </p>

      <h2 className="mt-8 font-semibold">Members</h2>
      <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {members.map((m) => (
          <li key={m.id} className="flex items-center justify-between p-4">
            <span>
              <span className="font-medium">{m.user.name ?? m.user.email}</span>
              <span className="block text-sm text-slate-500">{m.user.email}</span>
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
              {m.role.replaceAll("_", " ")}
            </span>
          </li>
        ))}
      </ul>

      {can(membership.role, "member:invite") && (
        <>
          <h2 className="mt-8 font-semibold">Invite a member</h2>
          <div className="mt-3">
            <InviteMemberForm workspaceId={workspaceId} />
          </div>
        </>
      )}
    </main>
  );
}
