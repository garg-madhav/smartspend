import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { createDuesForAllMembers, listDues } from "@/server/college";
type Params = { params: Promise<{ workspaceId: string }> };
const schema = z.object({ periodLabel: z.string().min(1).max(80), amountPaise: z.number().int().positive() });
export async function GET(_r: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId } = await params;
    return NextResponse.json(await listDues(u.id, workspaceId));
  } catch (e) { return errorResponse(e); }
}
export async function POST(request: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId } = await params;
    const input = schema.parse(await request.json());
    return NextResponse.json(await createDuesForAllMembers(u.id, workspaceId, input.periodLabel, input.amountPaise), { status: 201 });
  } catch (e) { return errorResponse(e); }
}
