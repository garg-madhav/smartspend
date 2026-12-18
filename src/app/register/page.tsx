import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export default function RegisterPage() {
  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="text-2xl font-bold">Create your SmartSpend account</h1>
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <AuthForm mode="register" />
      </div>
      <p className="mt-4 text-sm text-slate-600">
        Already have an account? <Link className="font-medium text-emerald-700" href="/login">Sign in</Link>
      </p>
    </main>
  );
}
