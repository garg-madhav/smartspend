import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { AppShell } from "@/components/app-shell";
import { GuidedTour } from "@/components/guided-tour";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: session.user.id } },
    include: { workspace: true },
  });
  if (!member) redirect("/dashboard");

  return (
    <AppShell
      workspaceId={workspaceId}
      workspaceName={member.workspace.name}
      userName={session.user.name ?? session.user.email ?? ""}
    >
      {children}
      <GuidedTour />
    </AppShell>
  );
}
