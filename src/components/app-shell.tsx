"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Building2,
  Menu,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  Plus,
  ReceiptIndianRupee,
  Scale,
  Users,
  Wallet,
  X,
} from "lucide-react";

const NAV = [
  { label: "Overview", path: "", icon: LayoutDashboard, chip: "from-emerald-400 to-teal-600", glow: "shadow-emerald-500/50" },
  { label: "Expenses", path: "/expenses", icon: ReceiptIndianRupee, chip: "from-sky-400 to-blue-600", glow: "shadow-sky-500/50" },
  { label: "Finance", path: "/finance", icon: Wallet, chip: "from-amber-400 to-orange-600", glow: "shadow-amber-500/50" },
  { label: "Accounts & ledger", path: "/accounts", icon: Scale, chip: "from-violet-400 to-purple-600", glow: "shadow-violet-500/50" },
  { label: "Budgets", path: "/budgets", icon: PiggyBank, chip: "from-rose-400 to-pink-600", glow: "shadow-rose-500/50" },
  { label: "Bank reconciliation", path: "/bank", icon: Landmark, chip: "from-cyan-400 to-teal-600", glow: "shadow-cyan-500/50" },
  { label: "Splits & recurring", path: "/splits", icon: Users, chip: "from-fuchsia-400 to-purple-600", glow: "shadow-fuchsia-500/50" },
  { label: "College club", path: "/college", icon: GraduationCap, chip: "from-orange-400 to-rose-600", glow: "shadow-orange-500/50" },
  { label: "Reports", path: "/reports", icon: BarChart3, chip: "from-indigo-400 to-violet-600", glow: "shadow-indigo-500/50" },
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
  const [open, setOpen] = useState(false);
  const isActive = (path: string) =>
    path === "" ? pathname === base : pathname.startsWith(base + path);

  const navList = (expanded: boolean) => (
    <nav className="flex flex-col gap-1.5 px-2.5">
      {NAV.map((item) => {
        const active = isActive(item.path);
        const Icon = item.icon;
        return (
          <Link
            key={item.label}
            href={base + item.path}
            onClick={() => setOpen(false)}
            title={item.label}
            className={`group flex items-center gap-3 rounded-2xl px-2.5 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-95 ${
              active
                ? "bg-white/10 text-white shadow-inner ring-1 ring-white/15"
                : "text-slate-400 hover:bg-white/5 hover:text-white"
            } ${expanded ? "" : "justify-center px-0"}`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.chip} text-white transition-transform duration-200 group-hover:scale-110 ${
                active ? `shadow-lg ${item.glow}` : "opacity-80"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            {expanded && <span className="truncate">{item.label}</span>}
            {expanded && active && <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400 shadow shadow-emerald-400" />}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarBody = (expanded: boolean) => (
    <div className="flex h-full flex-col overflow-y-auto pb-4">
      <div className={`flex items-center gap-3 px-4 py-5 ${expanded ? "" : "justify-center px-2"}`}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-300 via-teal-500 to-sky-600 text-lg font-extrabold text-white shadow-lg shadow-emerald-500/40">
          ₹
        </span>
        {expanded && (
          <div className="min-w-0">
            <p className="truncate font-extrabold tracking-tight text-white">SmartSpend</p>
            <p className="flex items-center gap-1 truncate text-xs text-slate-400">
              <Building2 className="h-3 w-3 shrink-0" /> {workspaceName}
            </p>
          </div>
        )}
      </div>
      {navList(expanded)}
      <div className="mt-auto px-3 pt-6">
        <Link
          href={`${base}/expenses/new`}
          onClick={() => setOpen(false)}
          className={`flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-500 to-sky-600 font-bold text-white shadow-lg shadow-teal-600/40 transition active:scale-95 ${
            expanded ? "px-4 py-3" : "mx-auto h-11 w-11"
          }`}
          title="New expense"
        >
          <Plus className="h-5 w-5" />
          {expanded && "New expense"}
        </Link>
        {expanded && (
          <div className="mt-4 px-1">
            <Link href="/dashboard" className="text-xs font-medium text-slate-400 hover:text-white">
              ← All workspaces
            </Link>
            <div className="mt-3 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-400 to-indigo-600 text-xs font-bold text-white">
                {userName.slice(0, 1).toUpperCase()}
              </span>
              <p className="truncate text-sm font-semibold text-slate-200">{userName}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Laptop/Mac: permanent side bar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-white/10 bg-gradient-to-b from-slate-950 via-[#06231f] to-slate-950 shadow-2xl lg:block">
        {sidebarBody(true)}
      </aside>

      {/* Mobile/tablet: one clean screen, side bar only when opened */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/10 bg-gradient-to-r from-slate-950 via-[#06231f] to-slate-950 px-4 py-3 shadow-lg lg:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Open side menu"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-600 text-white shadow-lg shadow-teal-600/40 active:scale-90"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-300 via-teal-500 to-sky-600 font-extrabold text-white shadow">₹</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold leading-tight text-white">SmartSpend</p>
          <p className="truncate text-xs text-slate-400">{workspaceName}</p>
        </div>
        <Link href={`${base}/expenses/new`} aria-label="New expense"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white shadow-lg shadow-fuchsia-600/40 active:scale-90">
          <Plus className="h-5 w-5" />
        </Link>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-[slidein_.25s_ease-out] bg-gradient-to-b from-slate-950 via-[#06231f] to-slate-950 shadow-2xl">
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white active:scale-90"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarBody(true)}
          </aside>
        </div>
      )}

      <div className="min-w-0 lg:pl-64">{children}</div>
      <style>{`@keyframes slidein{from{transform:translateX(-100%)}to{transform:translateX(0)}}`}</style>
    </div>
  );
}
