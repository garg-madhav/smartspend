import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/server/auth";
import { listMyWorkspaces } from "@/server/workspaces";
import { CreateWorkspaceForm } from "@/components/workspace-forms";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const memberships = await listMyWorkspaces(session.user.id);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Your workspaces</h1>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button className="text-sm font-medium text-slate-300">Sign out</button>
        </form>
      </div>
      <p className="mt-1 text-slate-300">Signed in as {session.user.email}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {memberships.length === 0 && (
          <p className="rounded-xl bg-white/[0.06] p-4 ring-1 ring-white/10 text-slate-300">
            No workspaces yet. Create your first one below — you’ll be its Owner.
          </p>
        )}
        {memberships.map((m) => (
          <Link
            key={m.id}
            href={`/dashboard/${m.workspaceId}`}
            className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <span><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 font-bold text-white shadow-md shadow-emerald-500/25">{m.workspace.name[0]}</span><span className="mt-3 block font-semibold">{m.workspace.name}</span></span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700">
              {m.role.replaceAll("_", " ")}
            </span>
          </Link>
        ))}
      </div>

      <h2 className="mt-10 font-semibold">Create a workspace</h2>
      <div className="mt-3">
        <CreateWorkspaceForm />
      </div>
    </main>
  );
}
