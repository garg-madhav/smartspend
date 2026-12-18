import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { recordDuePayment, waiveDue } from "@/server/college";
type Params = { params: Promise<{ workspaceId: string; dueId: string }> };
const schema = z.union([
  z.object({ amountPaise: z.number().int().positive() }),
  z.object({ waiveNote: z.string().min(1) }),
]);
export async function POST(request: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId, dueId } = await params;
    const input = schema.parse(await request.json());
    const due = "waiveNote" in input
      ? await waiveDue(u.id, workspaceId, dueId, input.waiveNote)
      : await recordDuePayment(u.id, workspaceId, dueId, input.amountPaise);
    return NextResponse.json({ due });
  } catch (e) { return errorResponse(e); }
}
