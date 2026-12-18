import { NextResponse } from "next/server";
import { recordPaymentsSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { recordExpensePayments } from "@/server/approvals";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; expenseId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId, expenseId } = await params;
    const input = recordPaymentsSchema.parse(await request.json());
    const allocations = await recordExpensePayments(
      user.id,
      workspaceId,
      expenseId,
      input.allocations,
    );
    return NextResponse.json({ allocations }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
