import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { settleUpSummary } from "@/server/phase10";
type Params = { params: Promise<{ workspaceId: string }> };
export async function GET(_r: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ balances: await settleUpSummary(user.id, workspaceId) });
  } catch (e) { return errorResponse(e); }
}
