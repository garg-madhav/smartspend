import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { HttpError } from "@/server/workspaces";
import { listCategories } from "@/server/expenses";
import { ExpenseForm } from "@/components/expense-form";

export const dynamic = "force-dynamic";

export default async function NewExpensePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { workspaceId } = await params;

  let categories;
  try {
    categories = await listCategories(session.user.id, workspaceId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-bold">New expense</h1>
      <p className="mt-1 text-slate-300">
        Upload a receipt to pre-fill the form, or enter everything manually.
        Submitting sends it for approval — it does not approve or reimburse it.
      </p>
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur/[0.06] p-6 backdrop-blur shadow-sm">
        <ExpenseForm workspaceId={workspaceId} categories={categories} />
      </div>
    </main>
  );
}
