import { NextResponse } from "next/server";
import { accountTransactionSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { recordAccountTransaction } from "@/server/accounting";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; accountId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, accountId } = await params;
    const input = accountTransactionSchema.parse(await request.json());
    const entry = await recordAccountTransaction(user.id, workspaceId, accountId, input);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
