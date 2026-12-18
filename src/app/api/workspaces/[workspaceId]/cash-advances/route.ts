import { NextResponse } from "next/server";
import { createCashAdvanceSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createCashAdvance, listCashAdvances } from "@/server/finance";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ advances: await listCashAdvances(user.id, workspaceId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = createCashAdvanceSchema.parse(await request.json());
    const advance = await createCashAdvance(user.id, workspaceId, input);
    return NextResponse.json({ advance }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
