import Link from "next/link";
import { ShieldCheck, Wallet, WifiOff } from "lucide-react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-sky-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/150/20 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 font-bold shadow-lg shadow-emerald-500/30">
            ₹
          </span>
          <span className="text-lg font-bold">SmartSpend</span>
        </Link>
        <div className="relative mt-auto">
          <h2 className="max-w-md text-4xl font-bold leading-tight">
            Team money, tracked honestly.
          </h2>
          <ul className="mt-8 space-y-4 text-slate-300">
            <li className="flex gap-3">
              <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              Claimed, approved and reimbursed amounts never get confused.
            </li>
            <li className="flex gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              Cash verification with journey details and vendor confirmation.
            </li>
            <li className="flex gap-3">
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              Offline-first submission that syncs without duplicates.
            </li>
          </ul>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <span className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 font-bold text-white lg:hidden">
            ₹
          </span>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-slate-300">{subtitle}</p>
          <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-6 backdrop-blur shadow-sm">
            {children}
          </div>
          <p className="mt-4 text-sm text-slate-300">{footer}</p>
        </div>
      </section>
    </main>
  );
}
