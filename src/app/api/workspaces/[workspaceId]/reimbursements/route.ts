import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { listReimbursements } from "@/server/finance";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ reimbursements: await listReimbursements(user.id, workspaceId) });
  } catch (error) {
    return errorResponse(error);
  }
}
