import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { trialBalance } from "@/server/accounting";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json(await trialBalance(user.id, workspaceId));
  } catch (error) {
    return errorResponse(error);
  }
}
