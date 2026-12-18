"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { loginSchema, registerSchema } from "@/lib/validation";
import type { z } from "zod";

type FormValues = z.infer<typeof registerSchema>;

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [otpStep, setOtpStep] = useState<{ email: string; password: string; devCode?: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [showVerifyHelp, setShowVerifyHelp] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(mode === "register" ? registerSchema : loginSchema) as never,
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    if (mode === "register") {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not create account");
        return;
      }
      // Only show the code screen when a code can actually reach the user.
      // Before email sending is configured (or if sending failed), no code
      // arrives, so go straight to sign-in instead of a dead-end screen.
      if (data.otpSent || data.devCode) {
        setOtpStep({ email: values.email, password: values.password, devCode: data.devCode });
        return;
      }
      const result = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
      if (result?.error) {
        setError("Account created, but the verification email could not be sent. Please sign in, or try again in a few minutes.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
      return;
    }
    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });
    if (result?.error) {
      setError("Invalid email or password — or your email is not verified yet.");
      setShowVerifyHelp(true);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  const field =
    "w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (!otpStep) return;
    const res = await fetch("/api/auth/otp/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: otpStep.email, code: otp }) });
    if (!res.ok) { setError((await res.json().catch(() => ({}))).error ?? "Wrong code"); return; }
    const result = await signIn("credentials", { email: otpStep.email, password: otpStep.password, redirect: false });
    if (result?.error) { setError("Verified ✓ Now sign in."); setOtpStep(null); return; }
    router.push("/dashboard"); router.refresh();
  }
  // Recovery for accounts created before email verification was switched on:
  // they cannot sign in until verified, so let them request a code here.
  async function requestCodeFromLogin() {
    const email = getValues("email");
    const password = getValues("password");
    if (!email) { setError("Enter your email first, then tap this again."); return; }
    const res = await fetch("/api/auth/otp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Could not send a code. Please try again in a minute."); return; }
    if (!data.sent && !data.devCode) { setError("Email sending is not set up yet, so no code can arrive. You can sign in without verification for now."); return; }
    setError(null);
    setOtpStep({ email, password, devCode: data.devCode });
  }
  async function resendOtp() {
    if (!otpStep) return;
    const res = await fetch("/api/auth/otp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: otpStep.email }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setError(data.error ?? "Could not resend"); else { setError(null); setOtpStep({ ...otpStep, devCode: data.devCode }); }
  }

  if (otpStep) return (
    <form onSubmit={verifyOtp} className="space-y-4 text-center">
      <div className="animate-floaty text-5xl">📧</div>
      <h2 className="text-xl font-extrabold">Check your email</h2>
      <p className="text-sm text-slate-300">We sent a 6-digit code to <b>{otpStep.email}</b>. Enter it to verify your account.</p>
      {otpStep.devCode && <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-200">Dev mode (no email service yet): your code is <b className="text-lg tracking-widest">{otpStep.devCode}</b></p>}
      <input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code"
        placeholder="••••••" className="w-full rounded-2xl border border-white/15 bg-black/30 px-4 py-4 text-center text-3xl font-extrabold tracking-[0.5em]" />
      {error && <p className="rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</p>}
      <button disabled={otp.length !== 6} className="w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-600 px-4 py-3 font-bold text-white shadow-lg disabled:opacity-50 active:scale-95">Verify & continue 🚀</button>
      <button type="button" onClick={resendOtp} className="text-sm font-semibold text-emerald-300">Resend code</button>
    </form>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {mode === "register" && (
        <label className="block text-sm">
          Name
          <input className={field} {...register("name")} autoComplete="name" />
          {errors.name && <span className="text-red-600">{errors.name.message}</span>}
        </label>
      )}
      <label className="block text-sm">
        Email
        <input className={field} type="email" {...register("email")} autoComplete="email" />
        {errors.email && <span className="text-red-600">{errors.email.message}</span>}
      </label>
      <label className="block text-sm">
        Password
        <input
          className={field}
          type="password"
          {...register("password")}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
        />
        {errors.password && <span className="text-red-600">{errors.password.message}</span>}
      </label>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button
        disabled={isSubmitting}
        className="w-full rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {isSubmitting ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}
      </button>
      {mode === "login" && (
        <p className="text-right text-sm">
          <Link className="font-semibold text-emerald-300" href="/forgot-password">
            Forgot password?
          </Link>
        </p>
      )}
      {mode === "login" && showVerifyHelp && (
        <button type="button" onClick={requestCodeFromLogin} className="w-full text-sm font-semibold text-emerald-300">
          Email not verified? Send me a verification code
        </button>
      )}
    </form>
  );
}
