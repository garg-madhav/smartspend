import { NextResponse } from "next/server";
import { updateMemberRoleSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { updateMemberRole } from "@/server/workspaces";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = updateMemberRoleSchema.parse(await request.json());
    const member = await updateMemberRole(user.id, workspaceId, input.memberId, input.role);
    return NextResponse.json({ member });
  } catch (error) {
    return errorResponse(error);
  }
}
