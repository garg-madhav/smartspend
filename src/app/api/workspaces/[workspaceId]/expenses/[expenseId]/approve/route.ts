import { NextResponse } from "next/server";
import { approveExpenseSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { decideExpense } from "@/server/approvals";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const input = approveExpenseSchema.parse(await request.json());
    const expense = await decideExpense(user.id, workspaceId, expenseId, input);
    return NextResponse.json({ expense });
  } catch (error) {
    return errorResponse(error);
  }
}
