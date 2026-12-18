import { NextResponse } from "next/server";
import { createWorkspaceSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { createWorkspace, listMyWorkspaces } from "@/server/workspaces";

export async function GET() {
  try {
    const user = await requireUser();
    const memberships = await listMyWorkspaces(user.id);
    return NextResponse.json({
      workspaces: memberships.map((m) => ({ ...m.workspace, role: m.role })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = createWorkspaceSchema.parse(await request.json());
    const workspace = await createWorkspace(user.id, input.name, input.currency);
    return NextResponse.json({ workspace }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
