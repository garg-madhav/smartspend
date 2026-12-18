import { NextResponse } from "next/server";
import { payReimbursementSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { payReimbursement } from "@/server/finance";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; reimbursementId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, reimbursementId } = await params;
    const input = payReimbursementSchema.parse(await request.json());
    const payment = await payReimbursement(user.id, workspaceId, reimbursementId, input);
    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
