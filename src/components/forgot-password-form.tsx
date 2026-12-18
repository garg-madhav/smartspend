"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

const field =
  "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

export function ForgotPasswordForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not send a code. Please try again.");
        return;
      }
      setDevCode(data.devCode);
      setStep("code");
    } finally {
      setBusy(false);
    }
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Both passwords do not match. Please type them again.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not reset your password. Please try again.");
        return;
      }
      const result = await signIn("credentials", { email, password: newPassword, redirect: false });
      if (result?.error) {
        router.push("/login");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="space-y-3">
        <div className="animate-floaty text-center text-5xl">🔑</div>
        <p className="text-center text-sm text-slate-300">
          Enter your account email. We will send a 6-digit code to reset your password.
        </p>
        <label className="block text-sm">
          Email
          <input
            className={field}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button
          disabled={busy}
          className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-600 px-4 py-3 font-bold text-white shadow-lg disabled:opacity-50 active:scale-95"
        >
          {busy ? "Sending…" : "Send reset code 📧"}
        </button>
        <p className="text-center text-sm">
          Remembered it?{" "}
          <Link className="font-semibold text-emerald-300" href="/login">
            Sign in
          </Link>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={reset} className="space-y-3">
      <div className="animate-floaty text-center text-5xl">📧</div>
      <p className="text-center text-sm text-slate-300">
        If an account exists for <b>{email}</b>, a 6-digit code is on its way. Check Inbox,
        Promotions and Spam. It expires in 10 minutes.
      </p>
      {devCode && (
        <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-center text-sm text-amber-200">
          Dev mode (no email service yet): your code is{" "}
          <b className="text-lg tracking-widest">{devCode}</b>
        </p>
      )}
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="••••••"
        className="w-full rounded-2xl border border-white/15 bg-black/30 px-4 py-4 text-center text-3xl font-extrabold tracking-[0.5em]"
      />
      <label className="block text-sm">
        New password (at least 8 characters)
        <input
          className={field}
          type="password"
          required
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      <label className="block text-sm">
        Type new password again
        <input
          className={field}
          type="password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button
        disabled={busy || code.length !== 6}
        className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-600 px-4 py-3 font-bold text-white shadow-lg disabled:opacity-50 active:scale-95"
      >
        {busy ? "Please wait…" : "Set new password & sign in 🚀"}
      </button>
      <button
        type="button"
        onClick={() => sendCode()}
        className="w-full text-sm font-semibold text-emerald-300"
      >
        Resend code
      </button>
    </form>
  );
}
