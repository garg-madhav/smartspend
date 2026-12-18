import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { autoMatchBankTransactions } from "@/server/budgets-bank";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const result = await autoMatchBankTransactions(user.id, workspaceId);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
