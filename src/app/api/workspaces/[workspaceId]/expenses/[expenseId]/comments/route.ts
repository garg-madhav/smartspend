import { NextResponse } from "next/server";
import { expenseCommentSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { addExpenseComment } from "@/server/approvals";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const input = expenseCommentSchema.parse(await request.json());
    const comment = await addExpenseComment(user.id, workspaceId, expenseId, input.body);
    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
