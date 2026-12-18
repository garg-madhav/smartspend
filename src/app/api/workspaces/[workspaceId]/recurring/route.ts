import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { createRecurring, listRecurring, runDueRecurring } from "@/server/phase10";
type Params = { params: Promise<{ workspaceId: string }> };
const schema = z.object({
  merchant: z.string().max(120).optional(),
  description: z.string().min(1).max(300),
  categoryId: z.string().optional(),
  amountPaise: z.number().int().positive(),
  frequency: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]),
  nextRunOn: z.string().min(8),
});
export async function GET(_r: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const ran = await runDueRecurring(user.id, workspaceId);
    return NextResponse.json({ recurring: await listRecurring(user.id, workspaceId), created: ran.created });
  } catch (e) { return errorResponse(e); }
}
export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = schema.parse(await request.json());
    return NextResponse.json({ recurring: await createRecurring(user.id, workspaceId, input) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
