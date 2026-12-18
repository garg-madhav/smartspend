import { NextResponse } from "next/server";
import { inviteMemberSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { inviteMember } from "@/server/workspaces";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const input = inviteMemberSchema.parse(await request.json());
    const { invitation, token } = await inviteMember(
      user.id,
      workspaceId,
      input.email,
      input.role,
    );
    // TODO(phase: notifications): email this link instead of returning it.
    return NextResponse.json(
      { invitationId: invitation.id, invitePath: `/invite/${token}` },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
