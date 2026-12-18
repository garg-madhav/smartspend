import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { syncReimbursements } from "@/server/finance";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const reimbursements = await syncReimbursements(user.id, workspaceId, expenseId);
    return NextResponse.json({ reimbursements });
  } catch (error) {
    return errorResponse(error);
  }
}
