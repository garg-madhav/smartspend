import { NextResponse } from "next/server";
import { createFinancialAccountSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createFinancialAccount, listFinancialAccounts } from "@/server/accounting";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ accounts: await listFinancialAccounts(user.id, workspaceId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = createFinancialAccountSchema.parse(await request.json());
    const account = await createFinancialAccount(user.id, workspaceId, input);
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
