import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireUser } from "@/server/api";
import { reverseJournalEntry } from "@/server/accounting";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; entryId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, entryId } = await params;
    const { reason } = z
      .object({ reason: z.string().trim().min(3).max(300) })
      .parse(await request.json());
    const entry = await reverseJournalEntry(user.id, workspaceId, entryId, reason);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
