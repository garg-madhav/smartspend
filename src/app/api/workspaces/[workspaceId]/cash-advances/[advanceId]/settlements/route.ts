import { NextResponse } from "next/server";
import { createSettlementSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createSettlement } from "@/server/finance";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; advanceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, advanceId } = await params;
    const input = createSettlementSchema.parse(await request.json());
    const settlement = await createSettlement(user.id, workspaceId, advanceId, input);
    return NextResponse.json({ settlement }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
