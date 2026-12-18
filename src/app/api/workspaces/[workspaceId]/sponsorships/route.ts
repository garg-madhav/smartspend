import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { createSponsorship, listSponsorships } from "@/server/college";
type Params = { params: Promise<{ workspaceId: string }> };
const schema = z.object({ sponsorName: z.string().min(1).max(160), contactName: z.string().max(120).optional(), promisedPaise: z.number().int().positive(), eventId: z.string().optional(), note: z.string().max(500).optional() });
export async function GET(_r: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId } = await params;
    return NextResponse.json({ sponsorships: await listSponsorships(u.id, workspaceId) });
  } catch (e) { return errorResponse(e); }
}
export async function POST(request: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId } = await params;
    return NextResponse.json({ sponsorship: await createSponsorship(u.id, workspaceId, schema.parse(await request.json())) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
