import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { confirmSettlement } from "@/server/finance";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; settlementId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, settlementId } = await params;
    const { approve } = z.object({ approve: z.boolean() }).parse(await request.json());
    const settlement = await confirmSettlement(user.id, workspaceId, settlementId, approve);
    return NextResponse.json({ settlement });
  } catch (error) {
    return errorResponse(error);
  }
}
