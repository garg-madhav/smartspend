import { NextResponse } from "next/server";
import { witnessRequestSchema, witnessResponseSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { requestWitness, respondAsWitness } from "@/server/verification";

type Params = { params: Promise<{ workspaceId: string; expenseId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const input = witnessRequestSchema.parse(await request.json());
    const witness = await requestWitness(user.id, workspaceId, expenseId, input.witnessUserId);
    return NextResponse.json({ witness }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const input = witnessResponseSchema.parse(await request.json());
    const witness = await respondAsWitness(
      user.id,
      workspaceId,
      expenseId,
      input.confirm,
      input.note,
    );
    return NextResponse.json({ witness });
  } catch (error) {
    return errorResponse(error);
  }
}
