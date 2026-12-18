import { AcceptInvite } from "@/components/accept-invite";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-bold">You’ve been invited to a SmartSpend workspace</h1>
      <p className="mt-2 text-slate-600">
        Sign in with the email this invitation was sent to, then accept below.
      </p>
      <div className="mt-6">
        <AcceptInvite token={token} />
      </div>
    </main>
  );
}
