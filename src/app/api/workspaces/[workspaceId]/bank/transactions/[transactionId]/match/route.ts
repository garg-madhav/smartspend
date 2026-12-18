import { NextResponse } from "next/server";
import { matchBankTransactionSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { matchBankTransaction } from "@/server/budgets-bank";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; transactionId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, transactionId } = await params;
    const input = matchBankTransactionSchema.parse(await request.json());
    const result = await matchBankTransaction(user.id, workspaceId, transactionId, input);
    return NextResponse.json({ result });
  } catch (error) {
    return errorResponse(error);
  }
}
