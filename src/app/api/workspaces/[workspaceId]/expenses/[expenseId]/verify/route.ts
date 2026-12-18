import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { runVerificationChecks } from "@/server/verification";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const flags = await runVerificationChecks(user.id, workspaceId, expenseId);
    return NextResponse.json({ flags });
  } catch (error) {
    return errorResponse(error);
  }
}
