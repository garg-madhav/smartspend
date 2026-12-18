import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot password?"
      subtitle="No problem — reset it with a code sent to your email."
      footer={<>New here? <Link className="font-medium text-emerald-700" href="/register">Create an account</Link></>}
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
