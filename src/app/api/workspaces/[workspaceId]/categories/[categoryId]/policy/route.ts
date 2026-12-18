import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { setCategoryPolicy } from "@/server/phase10";
type Params = { params: Promise<{ workspaceId: string; categoryId: string }> };
const schema = z.object({ policyLimitPaise: z.number().int().positive().nullable() });
export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId, categoryId } = await params;
    const input = schema.parse(await request.json());
    return NextResponse.json({ category: await setCategoryPolicy(user.id, workspaceId, categoryId, input.policyLimitPaise) });
  } catch (e) { return errorResponse(e); }
}
