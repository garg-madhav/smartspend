"use client";

import { useState } from "react";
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
  const {
    register,
    handleSubmit,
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
      if (!res.ok) {
        setError((await res.json()).error ?? "Could not create account");
        return;
      }
    }
    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });
    if (result?.error) {
      setError("Invalid email or password");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  const field =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";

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
    </form>
  );
}
