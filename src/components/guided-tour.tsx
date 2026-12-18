"use client";
import { useEffect, useState } from "react";

const STEPS = [
  { emoji: "👋", title: "Welcome to SmartSpend!", text: "Your team spends money — SmartSpend tracks every rupee. This 30-second tour shows you around.", grad: "from-emerald-500 to-teal-600" },
  { emoji: "🧾", title: "Add an expense", text: "Paid for travel, food or printing? Tap the colourful + button, add the amount and a photo. No internet? It saves on your phone and syncs later.", grad: "from-sky-500 to-indigo-600" },
  { emoji: "✅", title: "Approvals", text: "A manager approves, partially approves, or rejects each claim. Claimed ₹200 but approved ₹150? Both amounts stay recorded — no confusion.", grad: "from-violet-500 to-purple-600" },
  { emoji: "💸", title: "Get paid back", text: "SmartSpend calculates exactly who is owed what. Reimbursements, splits and cash advances are all tracked until settled.", grad: "from-amber-500 to-orange-600" },
  { emoji: "📊", title: "Budgets & reports", text: "See where money goes, stay inside budgets, reconcile bank statements, and export reports — proper books, automatically.", grad: "from-fuchsia-500 to-pink-600" },
  { emoji: "🎓", title: "College clubs", text: "Running a fest? Track event budgets, sponsorships promised vs received, and membership dues — all in the College club section.", grad: "from-rose-500 to-red-600" },
];

export function GuidedTour() {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    try { if (!localStorage.getItem("smartspend-tour-done")) setStep(0); } catch {}
  }, []);
  if (step < 0) return (
    <button onClick={() => setStep(0)} aria-label="Take the guided tour"
      className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-sky-600 text-lg font-extrabold text-white shadow-xl shadow-fuchsia-900/50 transition active:scale-90">?</button>
  );
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const close = () => { try { localStorage.setItem("smartspend-tour-done", "1"); } catch {} setStep(-1); };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-label="Guided tour">
      <div key={step} className="animate-pop w-full max-w-md overflow-hidden rounded-[2rem] border border-white/15 bg-[#0a1424] shadow-2xl">
        <div className={`bg-gradient-to-br ${s.grad} p-8 text-center`}>
          <div className="animate-floaty text-6xl">{s.emoji}</div>
          <h2 className="mt-4 text-2xl font-extrabold text-white">{s.title}</h2>
        </div>
        <p className="p-6 text-center leading-relaxed text-slate-200">{s.text}</p>
        <div className="flex items-center justify-center gap-2 pb-2">
          {STEPS.map((_, i) => (
            <span key={i} className={`h-2 rounded-full transition-all ${i === step ? "w-7 bg-emerald-400" : "w-2 bg-white/25"}`} />
          ))}
        </div>
        <div className="flex gap-3 p-5">
          <button onClick={close} className="flex-1 rounded-2xl bg-white/10 py-3 font-semibold text-slate-200 active:scale-95">Skip tour</button>
          <button onClick={() => last ? close() : setStep(step + 1)}
            className="flex-[2] rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-600 py-3 font-bold text-white shadow-lg shadow-teal-900/50 active:scale-95">
            {last ? "Start using SmartSpend 🚀" : `Next (${step + 1}/${STEPS.length}) →`}
          </button>
        </div>
      </div>
    </div>
  );
}
