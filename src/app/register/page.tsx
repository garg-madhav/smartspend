import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Set up your first workspace in under a minute."
      footer={<>Already have an account? <Link className="font-medium text-emerald-700" href="/login">Sign in</Link></>}
    >
      <AuthForm mode="register" />
    </AuthShell>
  );
}
