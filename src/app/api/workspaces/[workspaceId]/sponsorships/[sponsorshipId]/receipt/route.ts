import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { recordSponsorshipReceipt } from "@/server/college";
type Params = { params: Promise<{ workspaceId: string; sponsorshipId: string }> };
const schema = z.object({ amountPaise: z.number().int().positive() });
export async function POST(request: Request, { params }: Params) {
  try { const u = await requireUser(); const { workspaceId, sponsorshipId } = await params;
    const input = schema.parse(await request.json());
    return NextResponse.json({ sponsorship: await recordSponsorshipReceipt(u.id, workspaceId, sponsorshipId, input.amountPaise) });
  } catch (e) { return errorResponse(e); }
}
