import { NextResponse } from "next/server";
import { presignReceiptSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { presignReceipt } from "@/server/expenses";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = presignReceiptSchema.parse(await request.json());
    return NextResponse.json(await presignReceipt(user.id, workspaceId, input), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
