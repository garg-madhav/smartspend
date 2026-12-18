import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { completeReceipt } from "@/server/expenses";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string; receiptId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, receiptId } = await params;
    const receipt = await completeReceipt(user.id, workspaceId, receiptId);
    return NextResponse.json({
      receiptId: receipt.id,
      extractionStatus: receipt.extractionStatus,
      extractedData: receipt.extractedData,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
