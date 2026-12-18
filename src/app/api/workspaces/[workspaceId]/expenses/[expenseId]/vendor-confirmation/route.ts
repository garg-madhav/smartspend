import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { createVendorConfirmation } from "@/server/verification";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const result = await createVendorConfirmation(user.id, workspaceId, expenseId);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
