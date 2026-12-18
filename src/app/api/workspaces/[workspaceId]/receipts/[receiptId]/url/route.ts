import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/server/api";
import { receiptDownloadUrl } from "@/server/expenses";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string; receiptId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, receiptId } = await params;
    return NextResponse.json({ url: await receiptDownloadUrl(user.id, workspaceId, receiptId) });
  } catch (error) {
    return errorResponse(error);
  }
}
