import {
  Banknote,
  BookOpenCheck,
  Building2,
  Camera,
  Landmark,
  ReceiptText,
  ShieldCheck,
  Users,
  WifiOff,
} from "lucide-react";
import { ExpenseDemo } from "@/components/expense-demo";

const features = [
  { icon: Users, title: "Workspaces & roles", text: "Owner, Admin, Finance Manager, Approver, Member and Viewer — with strict isolation between workspaces.", status: "Phase 1" },
  { icon: Camera, title: "AI receipt extraction", text: "Merchant, date, tax and total extracted from a photo. You can always correct it — AI never approves an expense.", status: "Phase 2" },
  { icon: ReceiptText, title: "Approvals & reimbursements", text: "Claimed, approved and reimbursed amounts stay separate. Partial reimbursements and mixed payments supported.", status: "Phases 3–4" },
  { icon: Banknote, title: "Cash advances & settlement", text: "₹5,000 given for an event? Track who gave it, what was spent, and confirm the cash actually returned.", status: "Phase 4" },
  { icon: Landmark, title: "Accounts & double-entry ledger", text: "Cash, bank, wallet and card accounts. Posted journal entries balance and stay immutable; fixes use reversals.", status: "Phase 5" },
  { icon: WifiOff, title: "Offline-first submission", text: "Save expenses and photos locally with no internet, then sync safely with idempotency keys — no duplicates.", status: "Phase 6" },
  { icon: ShieldCheck, title: "Cash misuse prevention", text: "Journey details, vendor QR/OTP confirmation, witness confirmation, fare estimates and pattern detection.", status: "Phase 7" },
  { icon: BookOpenCheck, title: "Budgets & reconciliation", text: "Import bank statements, reconcile transactions, and generate reports and dashboards.", status: "Phases 8–9" },
];

export default function Home() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-white">₹</span>
          SmartSpend
        </div>
        <nav className="flex items-center gap-3 text-sm font-medium">
          <a href="/login" className="text-slate-700">Sign in</a>
          <a href="/register" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white">
            Create account
          </a>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
          For clubs, teams, startups & small businesses
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
          Team expenses and business finance, in one trustworthy place.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Submit expenses with receipts, get them approved, track who paid and how,
          settle cash advances, and keep proper books — without confusing approval,
          payment and reimbursement.
        </p>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <ExpenseDemo />
          <div className="rounded-2xl bg-slate-900 p-6 text-slate-100">
            <h3 className="flex items-center gap-2 font-semibold">
              <Building2 className="h-5 w-5 text-emerald-400" /> Built on sound rules
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li>• Money stored as integer paise — never floating-point.</li>
              <li>• Expense, payment, allocation, reimbursement, approval and ledger are separate concepts.</li>
              <li>• Every query scoped to an authorised workspace; permissions checked on the server.</li>
              <li>• A photo or AI cannot prove cash paid — verification reduces misuse, it does not fake certainty.</li>
              <li>• Audit logs for every sensitive change.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="text-2xl font-bold">What SmartSpend will do</h2>
        <p className="mt-1 text-slate-600">Built in phases. Status labels show what is planned, not yet implemented.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <article key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <f.icon className="h-6 w-6 text-emerald-600" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
              <span className="mt-3 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs">{f.status}</span>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        SmartSpend — a portfolio SaaS project, built step by step.
      </footer>
    </main>
  );
}
