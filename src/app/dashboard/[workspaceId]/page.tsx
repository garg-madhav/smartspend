import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowRight,
  Clock,
  HandCoins,
  Plus,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { can } from "@/lib/permissions";
import { HttpError, requireWorkspaceMember } from "@/server/workspaces";
import { getWorkspaceReport } from "@/server/reports";
import { InviteMemberForm } from "@/components/workspace-forms";
import { heroArt } from "@/lib/artwork";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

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

  const [members, report, recent] = await Promise.all([
    db.workspaceMember.findMany({
      where: { workspaceId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    getWorkspaceReport(session.user.id, workspaceId),
    db.expense.findMany({
      where: { workspaceId },
      include: { submittedBy: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);
  const t = report.totals;

  const stats = [
    {
      label: "Pending approvals",
      value: String(t.pendingCount),
      icon: Clock,
      href: `/dashboard/${workspaceId}/expenses`,
      tone: "bg-gradient-to-br from-amber-400 to-orange-500 text-white", card: "border-amber-400/30 bg-gradient-to-br from-amber-500/20 to-orange-500/10",
    },
    {
      label: "Approved spend",
      value: formatINR(t.approvedPaise),
      icon: Wallet,
      href: `/dashboard/${workspaceId}/reports`,
      tone: "bg-gradient-to-br from-emerald-400 to-teal-600 text-white", card: "border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 to-teal-500/10",
    },
    {
      label: "Reimbursements due",
      value: formatINR(t.reimbursementOutstandingPaise),
      icon: HandCoins,
      href: `/dashboard/${workspaceId}/finance`,
      tone: "bg-gradient-to-br from-sky-400 to-indigo-500 text-white", card: "border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-indigo-500/10",
    },
    {
      label: "Verification flags",
      value: String(t.openFlags),
      icon: ShieldAlert,
      href: `/dashboard/${workspaceId}/expenses`,
      tone: "bg-gradient-to-br from-rose-400 to-red-500 text-white", card: "border-rose-400/30 bg-gradient-to-br from-rose-500/20 to-red-500/10",
    },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <div className="relative overflow-hidden rounded-[2rem] p-6 text-white shadow-2xl shadow-emerald-950/60 ring-1 ring-white/20 sm:p-8"
        style={{ backgroundImage: `linear-gradient(120deg, rgba(2,44,34,.88), rgba(8,47,73,.72) 55%, rgba(76,29,149,.75)), url(${heroArt})`, backgroundSize: "cover", backgroundPosition: "center" }}>
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-20 right-32 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-100/90">Workspace</p><h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {membership.workspace.name}
          </h1>
          <p className="mt-1 text-emerald-50">
            {membership.role.replaceAll("_", " ")} · {membership.workspace.currency} ·
            claimed {formatINR(t.claimedPaise)}, approved {t.approvalRatePercent}%
          </p>
        </div>
        <Link
          href={`/dashboard/${workspaceId}/expenses/new`}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3.5 font-bold text-emerald-700 shadow-lg transition active:scale-[0.98] hover:bg-emerald-50 sm:w-auto sm:py-2.5"
        >
          <Plus className="h-4 w-4" /> New expense
        </Link>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              href={stat.href}
              className={`rounded-3xl border p-4 shadow-md shadow-slate-200/60 transition active:scale-[0.98] hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${stat.card}`}
            >
              <span className={`inline-flex rounded-xl p-2 ${stat.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">{stat.value}</p>
              <p className="text-sm text-slate-400">{stat.label}</p>
            </Link>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent expenses</h2>
            <Link
              href={`/dashboard/${workspaceId}/expenses`}
              className="flex items-center gap-1 text-sm font-medium text-emerald-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              No expenses yet. Submit your first one — it works offline too.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {recent.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/dashboard/${workspaceId}/expenses/${e.id}`}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {e.merchant ?? e.description}
                      </span>
                      <span className="block text-sm text-slate-400">
                        by {e.submittedBy.name ?? e.submittedBy.email}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <StatusBadge status={e.status} />
                      <span className="font-semibold">
                        {formatINR(e.claimedAmountPaise)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm lg:col-span-2">
          <h2 className="font-semibold">Members ({members.length})</h2>
          <ul className="mt-3 space-y-3">
            {members.map((m) => {
              const name = m.user.name ?? m.user.email;
              return (
                <li key={m.id} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-sky-500 text-xs font-bold text-white">
                    {initials(name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block truncate text-sm text-slate-400">
                      {m.user.email}
                    </span>
                  </span>
                  <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-xs font-medium">
                    {m.role.replaceAll("_", " ")}
                  </span>
                </li>
              );
            })}
          </ul>
          {can(membership.role, "member:invite") && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-semibold">Invite a member</h3>
              <InviteMemberForm workspaceId={workspaceId} />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
