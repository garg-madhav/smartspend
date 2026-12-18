import { VendorVerifyForm } from "@/components/vendor-verify-form";

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-bold">Confirm payment received</h1>
      <p className="mt-2 text-slate-300">
        A SmartSpend team member recorded a cash payment to you. Please enter
        the amount you actually received — this helps them keep honest records.
      </p>
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-6 backdrop-blur shadow-sm">
        <VendorVerifyForm token={token} />
      </div>
    </main>
  );
}
