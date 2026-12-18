import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your SmartSpend workspaces."
      footer={<>New here? <Link className="font-medium text-emerald-700" href="/register">Create an account</Link></>}
    >
      <AuthForm mode="login" />
    </AuthShell>
  );
}
