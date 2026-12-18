import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { settleSplit } from "@/server/phase10";
type Params = { params: Promise<{ workspaceId: string; splitId: string }> };
export async function POST(_r: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId, splitId } = await params;
    return NextResponse.json({ split: await settleSplit(user.id, workspaceId, splitId) });
  } catch (e) { return errorResponse(e); }
}
