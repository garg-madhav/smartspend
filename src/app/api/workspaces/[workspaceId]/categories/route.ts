import { NextResponse } from "next/server";
import { createCategorySchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createCategory, listCategories } from "@/server/expenses";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    return NextResponse.json({ categories: await listCategories(user.id, workspaceId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = createCategorySchema.parse(await request.json());
    const category = await createCategory(user.id, workspaceId, input.name);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
