import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { adminOverview } from "@/server/admin";
import { formatINR } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  let data;
  try { data = await adminOverview(session.user.id); } catch { notFound(); }
  const cards = [
    { emoji: "👥", label: "Total users", value: String(data.users), sub: `${data.usersToday} today · ${data.usersWeek} this week`, grad: "from-sky-500/25 to-white/[0.04] border-sky-400/30" },
    { emoji: "✅", label: "Email verified", value: String(data.verified), sub: data.users ? `${Math.round((data.verified / data.users) * 100)}% of users` : "—", grad: "from-emerald-500/25 to-white/[0.04] border-emerald-400/30" },
    { emoji: "🏢", label: "Workspaces", value: String(data.workspaces), sub: "clubs, teams & businesses", grad: "from-violet-500/25 to-white/[0.04] border-violet-400/30" },
    { emoji: "🧾", label: "Expenses", value: String(data.expenses), sub: `${data.expensesWeek} this week`, grad: "from-amber-500/25 to-white/[0.04] border-amber-400/30" },
    { emoji: "💸", label: "Total claimed", value: formatINR(data.claimedPaise), sub: `approved ${formatINR(data.approvedPaise)}`, grad: "from-fuchsia-500/25 to-white/[0.04] border-fuchsia-400/30" },
  ];
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href="/dashboard" className="text-sm font-semibold text-emerald-300">← Dashboard</Link>
      <h1 className="mt-2 text-3xl font-extrabold">🛠️ Owner admin panel</h1>
      <p className="mt-1 text-slate-300">Only you can see this page. Platform health at a glance.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-3xl border bg-gradient-to-br p-4 backdrop-blur ${c.grad}`}>
            <div className="text-2xl">{c.emoji}</div>
            <p className="mt-2 text-2xl font-extrabold">{c.value}</p>
            <p className="font-semibold">{c.label}</p>
            <p className="text-xs text-slate-400">{c.sub}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
          <h2 className="font-bold">🆕 Latest signups</h2>
          <ul className="mt-3 divide-y divide-white/10 text-sm">
            {data.recentUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-2 py-2.5">
                <span className="min-w-0"><b>{u.name ?? "—"}</b> <span className="text-slate-400">{u.email}</span></span>
                <span className="shrink-0 text-xs">{u.emailVerified ? "✅ verified" : "⏳ unverified"} · {u._count.memberships} workspace(s)</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
          <h2 className="font-bold">🏢 Latest workspaces</h2>
          <ul className="mt-3 divide-y divide-white/10 text-sm">
            {data.recentWorkspaces.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-2 py-2.5">
                <b className="min-w-0">{w.name}</b>
                <span className="shrink-0 text-xs text-slate-400">{w._count.members} members · {w._count.expenses} expenses · {w.createdAt.toLocaleDateString("en-IN")}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="mt-6 text-sm text-slate-400">Manage servers: Vercel (website) · Neon (database) · Render (Python). Code changes auto-deploy from GitHub.</p>
    </main>
  );
}
