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
      <p className="mt-2 text-slate-600">
        A SmartSpend team member recorded a cash payment to you. Please enter
        the amount you actually received — this helps them keep honest records.
      </p>
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <VendorVerifyForm token={token} />
      </div>
    </main>
  );
}
