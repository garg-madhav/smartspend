import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { createEvent, listEvents } from "@/server/college";
type Params = { params: Promise<{ workspaceId: string }> };
const schema = z.object({ name: z.string().min(1).max(160), description: z.string().max(500).optional(), venue: z.string().max(160).optional(), startsOn: z.string().min(8), endsOn: z.string().optional(), budgetPaise: z.number().int().min(0) });
export async function GET(_r: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId } = await params;
    return NextResponse.json({ events: await listEvents(u.id, workspaceId) });
  } catch (e) { return errorResponse(e); }
}
export async function POST(request: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId } = await params;
    return NextResponse.json({ event: await createEvent(u.id, workspaceId, schema.parse(await request.json())) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
