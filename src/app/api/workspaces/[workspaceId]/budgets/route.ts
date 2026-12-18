import { NextResponse } from "next/server";
import { createBudgetSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createBudget, listBudgets } from "@/server/budgets-bank";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ budgets: await listBudgets(user.id, workspaceId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = createBudgetSchema.parse(await request.json());
    const budget = await createBudget(user.id, workspaceId, input);
    return NextResponse.json({ budget }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
