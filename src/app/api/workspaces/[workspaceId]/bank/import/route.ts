import { NextResponse } from "next/server";
import { importBankCsvSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { importBankCsv } from "@/server/budgets-bank";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = importBankCsvSchema.parse(await request.json());
    const result = await importBankCsv(user.id, workspaceId, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
