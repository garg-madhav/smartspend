import { redirect } from "next/navigation";
import { GraduationCap, Handshake, PartyPopper, Users } from "lucide-react";
import { auth } from "@/server/auth";
import { formatINR } from "@/lib/money";
import { can } from "@/lib/permissions";
import { requireWorkspaceMember } from "@/server/workspaces";
import { listDues, listEvents, listSponsorships } from "@/server/college";
import { AmountButton, DuesForm, EventForm, SponsorshipForm } from "@/components/college-forms";
import { festArt } from "@/lib/artwork";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function CollegePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;
  const membership = await requireWorkspaceMember(session.user.id, workspaceId);
  const finance = can(membership.role, "finance:manage");
  const [events, sponsorships, duesData] = await Promise.all([
    listEvents(session.user.id, workspaceId),
    listSponsorships(session.user.id, workspaceId),
    listDues(session.user.id, workspaceId),
  ]);
  const { dues, summary } = duesData;

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <div className="relative overflow-hidden rounded-[2rem] p-6 text-white shadow-2xl ring-1 ring-white/20 sm:p-8"
        style={{ backgroundImage: `linear-gradient(120deg, rgba(80,7,36,.85), rgba(30,27,75,.65)), url(${festArt})`, backgroundSize: "cover", backgroundPosition: "center" }}>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          <GraduationCap className="h-9 w-9 text-amber-300" /> College club
        </h1>
        <p className="mt-2 max-w-xl text-rose-50/90">
          Fests and events with budgets, sponsorships promised vs received, and semester membership dues.
        </p>
      </div>

      <section className="mt-8 rounded-2xl border border-rose-400/30 bg-gradient-to-br from-rose-500/20 to-orange-500/10 p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <PartyPopper className="h-5 w-5 text-rose-600" /> Events & fests
        </h2>
        {events.length === 0 ? (
          <p className="mt-3 text-sm text-slate-300">No events yet. Create your fest, then tag expenses to it from each expense page.</p>
        ) : (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {events.map((e) => (
              <li key={e.id} className="rounded-xl bg-black/30 ring-1 ring-white/10 backdrop-blur p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <span>
                    <span className="font-semibold">{e.name}</span>
                    <span className="block text-sm text-slate-400">
                      {new Date(e.startsOn).toLocaleDateString("en-IN")}
                      {e.venue ? ` · ${e.venue}` : ""} · {e.expenseCount} expenses
                    </span>
                  </span>
                  <StatusBadge status={e.status} />
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full ${e.summary.overBudget ? "bg-gradient-to-r from-rose-400 to-red-500" : "bg-gradient-to-r from-rose-400 to-orange-400"}`}
                    style={{ width: `${Math.min(e.summary.budgetUsedPercent, 100)}%` }}
                  />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-slate-400">Budget</dt><dd className="font-semibold">{formatINR(e.summary.budgetPaise)}</dd></div>
                  <div><dt className="text-slate-400">Approved spend</dt><dd className="font-semibold">{formatINR(e.summary.approvedSpendPaise)} ({e.summary.budgetUsedPercent}%)</dd></div>
                  <div><dt className="text-slate-400">Sponsorship received</dt><dd className="font-semibold text-emerald-700">{formatINR(e.summary.sponsorshipReceivedPaise)} / {formatINR(e.summary.sponsorshipPromisedPaise)}</dd></div>
                  <div><dt className="text-slate-400">Net (received − spend)</dt><dd className={`font-semibold ${e.summary.netPaise >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{formatINR(e.summary.netPaise)}</dd></div>
                </dl>
                {e.summary.pendingSpendPaise > 0 && (
                  <p className="mt-2 text-sm text-amber-700">{formatINR(e.summary.pendingSpendPaise)} of claims still pending approval.</p>
                )}
              </li>
            ))}
          </ul>
        )}
        {finance && <div className="mt-4 rounded-xl bg-black/30 ring-1 ring-white/10 backdrop-blur p-4 shadow-sm"><EventForm workspaceId={workspaceId} /></div>}
      </section>

      <section className="mt-6 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/20 to-yellow-500/10 p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <Handshake className="h-5 w-5 text-amber-600" /> Sponsorships — promised vs received
        </h2>
        {sponsorships.length === 0 ? (
          <p className="mt-3 text-sm text-slate-300">No sponsors yet. Add one when they promise — track what actually arrives.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {sponsorships.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/30 ring-1 ring-white/10 backdrop-blur p-4 shadow-sm">
                <span>
                  <span className="font-medium">{s.sponsorName}</span>
                  <span className="block text-sm text-slate-400">
                    {s.event ? s.event.name : "General club fund"}
                    {s.contactName ? ` · ${s.contactName}` : ""}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <StatusBadge status={s.status} />
                  <span className="font-semibold">{formatINR(s.receivedPaise)} / {formatINR(s.promisedPaise)}</span>
                  {finance && s.receivedPaise < s.promisedPaise && (
                    <AmountButton url={`/api/workspaces/${workspaceId}/sponsorships/${s.id}/receipt`} buttonLabel="Record received" placeholder="₹ received" />
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {finance && <div className="mt-4 rounded-xl bg-black/30 ring-1 ring-white/10 backdrop-blur p-4 shadow-sm"><SponsorshipForm workspaceId={workspaceId} events={events} /></div>}
      </section>

      <section className="mt-6 rounded-2xl border border-teal-400/30 bg-gradient-to-br from-teal-500/20 to-emerald-500/10 p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold">
          <Users className="h-5 w-5 text-teal-600" /> Membership dues
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Collected {formatINR(summary.collectedPaise)} of {formatINR(summary.totalDuePaise)} · {summary.paidMembers} paid, {summary.pendingMembers} pending.
        </p>
        {dues.length > 0 && (
          <ul className="mt-4 space-y-2">
            {dues.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/30 ring-1 ring-white/10 backdrop-blur p-4 shadow-sm">
                <span>
                  <span className="font-medium">{d.user.name ?? d.user.email}</span>
                  <span className="block text-sm text-slate-400">{d.periodLabel}{d.note ? ` · ${d.note}` : ""}</span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <StatusBadge status={d.status} />
                  <span className="font-semibold">{formatINR(d.paidPaise)} / {formatINR(d.amountPaise)}</span>
                  {finance && d.status !== "PAID" && d.status !== "WAIVED" && (
                    <AmountButton url={`/api/workspaces/${workspaceId}/dues/${d.id}/pay`} buttonLabel="Record payment" placeholder="₹ paid" />
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {finance && <div className="mt-4 rounded-xl bg-black/30 ring-1 ring-white/10 backdrop-blur p-4 shadow-sm"><DuesForm workspaceId={workspaceId} /></div>}
      </section>
    </main>
  );
}
