import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { tagExpenseEvent } from "@/server/college";
type Params = { params: Promise<{ workspaceId: string; expenseId: string }> };
const schema = z.object({ eventId: z.string().nullable() });
export async function POST(request: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId, expenseId } = await params;
    const input = schema.parse(await request.json());
    return NextResponse.json({ expense: await tagExpenseEvent(u.id, workspaceId, expenseId, input.eventId) });
  } catch (e) { return errorResponse(e); }
}
