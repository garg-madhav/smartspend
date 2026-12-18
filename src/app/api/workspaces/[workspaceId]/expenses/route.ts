import { NextResponse } from "next/server";
import { createExpenseSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createExpense, listExpenses } from "@/server/expenses";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ expenses: await listExpenses(user.id, workspaceId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    // Workspace comes from the URL + membership check, never trusted from body alone.
    const input = createExpenseSchema.parse({ ...(await request.json()), workspaceId });
    const expense = await createExpense(user.id, input);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
