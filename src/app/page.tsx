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
import { heroArt } from "@/lib/artwork";

const features = [
  { icon: Users, title: "Workspaces & roles", text: "Owner, Admin, Finance Manager, Approver, Member and Viewer — with strict isolation between workspaces.", status: "Live", color: "from-emerald-400 to-teal-600" },
  { icon: Camera, title: "AI receipt extraction", text: "Merchant, date, tax and total extracted from a photo. You can always correct it — AI never approves an expense.", status: "Live", color: "from-sky-400 to-indigo-500" },
  { icon: ReceiptText, title: "Approvals & reimbursements", text: "Claimed, approved and reimbursed amounts stay separate. Partial reimbursements and mixed payments supported.", status: "Live", color: "from-violet-400 to-purple-600" },
  { icon: Banknote, title: "Cash advances & settlement", text: "₹5,000 given for an event? Track who gave it, what was spent, and confirm the cash actually returned.", status: "Live", color: "from-amber-400 to-orange-500" },
  { icon: Landmark, title: "Accounts & double-entry ledger", text: "Cash, bank, wallet and card accounts. Posted journal entries balance and stay immutable; fixes use reversals.", status: "Live", color: "from-rose-400 to-red-500" },
  { icon: WifiOff, title: "Offline-first submission", text: "Save expenses and photos locally with no internet, then sync safely with idempotency keys — no duplicates.", status: "Live", color: "from-cyan-400 to-sky-600" },
  { icon: ShieldCheck, title: "Cash misuse prevention", text: "Journey details, vendor QR/OTP confirmation, witness confirmation, fare estimates and pattern detection.", status: "Live", color: "from-lime-400 to-emerald-600" },
  { icon: BookOpenCheck, title: "Budgets & reconciliation", text: "Import bank statements, reconcile transactions, and generate reports and dashboards.", status: "Live", color: "from-fuchsia-400 to-pink-600" },
];

export default function Home() {
  return (
    <main className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-70"
        style={{ backgroundImage: `linear-gradient(180deg, rgba(5,11,20,.35), #050b14 92%), url(${heroArt})`, backgroundSize: "cover", backgroundPosition: "center" }} />
      <div className="relative">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/30">₹</span>
          SmartSpend
        </div>
        <nav className="flex items-center gap-3 text-sm font-medium">
          <a href="/login" className="text-slate-200">Sign in</a>
          <a href="/register" className="rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-1.5 text-white shadow-md shadow-emerald-500/25">
            Create account
          </a>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-10">
        <p className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
          💸 Team expense & money management
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          Your team spends money.{" "}
          <span className="text-shimmer bg-gradient-to-r from-emerald-300 via-teal-200 to-fuchsia-300 bg-clip-text text-transparent">
            SmartSpend tracks every rupee.
          </span>
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-300">
          A member pays for travel, food or printing → adds the expense with a photo →
          the manager approves it → SmartSpend calculates exactly how much to pay back.
          No confusion, no lost receipts, no cash misuse.
        </p>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <ExpenseDemo />
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-950 to-sky-950 p-6 text-slate-100 shadow-xl">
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

      <section className="mx-auto max-w-6xl px-6 pb-10">
        <h2 className="text-2xl font-bold">How it works — in 4 simple steps</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[["1","🧾","Add expense","Arjun paid ₹200 for an auto. He adds it with journey details — even offline."],["2","✅","Manager approves","The approver checks and approves ₹150. Claimed and approved stay separate."],["3","💸","Get paid back","SmartSpend shows ₹150 is owed to Arjun. Pay in parts or full — tracked."],["4","📊","See everything","Budgets, reports, cash advances and proper books update automatically."]].map(([n,emoji,title,text])=>(
            <div key={n} className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur transition hover:-translate-y-1">
              <div className="flex items-center justify-between"><span className="text-3xl">{emoji}</span><span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-sky-600 font-extrabold text-white">{n}</span></div>
              <h3 className="mt-4 font-bold">{title}</h3><p className="mt-1 text-sm text-slate-300">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-col items-start gap-3 rounded-3xl bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-fuchsia-500/20 p-5 ring-1 ring-white/10 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-semibold">New here? Create a free workspace for your club or team in under a minute.</p>
          <a href="/register" className="shrink-0 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-600 px-5 py-3 font-bold text-white shadow-lg shadow-teal-600/40 transition active:scale-95">Start free →</a>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 pb-10">
        <h2 className="text-2xl font-bold">Made for every kind of team</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[["🎓","College clubs","from-rose-500 to-orange-500"],["🚀","Startups","from-violet-500 to-indigo-600"],["🏪","Small business","from-amber-500 to-orange-600"],["🎉","Events & fests","from-fuchsia-500 to-pink-600"],["👥","Teams","from-sky-500 to-blue-600"],["💸","Cash advances","from-emerald-500 to-teal-600"]].map(([emoji,label,grad],i)=>(
            <div key={label} className={`animate-pop rounded-3xl bg-gradient-to-br ${grad} p-4 shadow-xl transition hover:-translate-y-1`} style={{animationDelay:`${i*70}ms`}}>
              <div className="animate-floaty text-3xl">{emoji}</div>
              <p className="mt-8 font-bold text-white">{label}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="text-2xl font-bold">Everything your team money needs</h2>
        <p className="mt-1 text-slate-300">One place for expenses, approvals, reimbursements, cash advances, budgets and proper books.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <article key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-5 backdrop-blur shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <span className={`inline-flex rounded-2xl bg-gradient-to-br p-2.5 text-white shadow-md ${f.color}`}>
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-300">{f.text}</p>
              <span className="mt-3 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">{f.status}</span>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/10 py-8 text-center text-sm text-slate-400">
        SmartSpend — a portfolio SaaS project, built step by step.
      </footer>
    </div></main>
  );
}
