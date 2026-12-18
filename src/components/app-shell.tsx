"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  ReceiptIndianRupee,
  Scale,
  Users,
  Wallet,
} from "lucide-react";

const NAV = [
  { label: "Overview", path: "", icon: LayoutDashboard, color: "text-emerald-400" },
  { label: "Expenses", path: "/expenses", icon: ReceiptIndianRupee, color: "text-sky-400" },
  { label: "Finance", path: "/finance", icon: Wallet, color: "text-amber-400" },
  { label: "Accounts & ledger", path: "/accounts", icon: Scale, color: "text-violet-400" },
  { label: "Budgets", path: "/budgets", icon: PiggyBank, color: "text-rose-400" },
  { label: "Bank reconciliation", path: "/bank", icon: Landmark, color: "text-cyan-400" },
  { label: "Splits & recurring", path: "/splits", icon: Users, color: "text-violet-400" },
  { label: "College club", path: "/college", icon: GraduationCap, color: "text-rose-400" },
  { label: "Reports", path: "/reports", icon: BarChart3, color: "text-fuchsia-400" },
];

export function AppShell({
  workspaceId,
  workspaceName,
  userName,
  children,
}: {
  workspaceId: string;
  workspaceName: string;
  userName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const base = `/dashboard/${workspaceId}`;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-slate-200 bg-gradient-to-b from-slate-950 via-emerald-950 to-slate-950 text-slate-100 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0">
        <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-600/25 via-teal-500/15 to-fuchsia-500/20 px-5 py-4 lg:bg-none lg:py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 font-bold text-white shadow-lg shadow-emerald-500/30">
            ₹
          </span>
          <div>
            <p className="font-bold leading-tight">SmartSpend</p>
            <p className="flex items-center gap-1 text-xs text-slate-400">
              <Building2 className="h-3 w-3" /> {workspaceName}
            </p>
          </div>
        </div>
        <nav className="hidden gap-1 overflow-x-auto px-3 pb-4 sm:flex lg:flex-col lg:overflow-visible">
          {NAV.map((item) => {
            const href = base + item.path;
            const active =
              item.path === "" ? pathname === base : pathname.startsWith(href);
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={href}
                className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-gradient-to-r from-emerald-500/25 to-sky-500/15 text-emerald-200"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 ${item.color}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden px-5 py-4 lg:block">
          <Link href="/dashboard" className="text-xs text-slate-400 hover:text-white">
            ← All workspaces
          </Link>
          <p className="mt-2 truncate text-sm font-medium">{userName}</p>
        </div>
      </aside>
      <div className="min-w-0 flex-1 pb-28 sm:pb-0">{children}</div>
      <Link href={`${base}/expenses/new`} aria-label="New expense"
        className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-sky-600 text-3xl font-light text-white shadow-xl shadow-emerald-600/40 active:scale-95 sm:hidden">+</Link>
      <nav className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-3xl border border-white/10 bg-slate-950/95 px-1 py-1 shadow-2xl shadow-slate-950/40 backdrop-blur sm:hidden">
        {NAV.slice(0, 5).map((item) => {
          const href = base + item.path;
          const active = item.path === "" ? pathname === base : pathname.startsWith(href);
          const Icon = item.icon;
          return (
            <Link key={item.label} href={href}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-[10px] font-semibold transition active:scale-95 ${active ? "bg-gradient-to-b from-emerald-500/30 to-sky-500/20 text-emerald-200" : "text-slate-400"}`}>
              <Icon className={`h-5 w-5 ${active ? item.color : ""}`} />
              {item.label.split(" ")[0]}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
