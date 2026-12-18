import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { listSplits, splitExpense } from "@/server/phase10";

type Params = { params: Promise<{ workspaceId: string; expenseId: string }> };
const schema = z.object({ memberUserIds: z.array(z.string().min(1)).min(1) });

export async function GET(_r: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    return NextResponse.json({ splits: await listSplits(user.id, workspaceId, expenseId) });
  } catch (e) { return errorResponse(e); }
}
export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const input = schema.parse(await request.json());
    return NextResponse.json({ splits: await splitExpense(user.id, workspaceId, expenseId, input.memberUserIds) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
