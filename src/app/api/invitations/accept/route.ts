import { NextResponse } from "next/server";
import { acceptInvitationSchema } from "@/lib/validation";
import { errorResponse, requireUser } from "@/server/api";
import { acceptInvitation } from "@/server/workspaces";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = acceptInvitationSchema.parse(await request.json());
    const member = await acceptInvitation(user.id, user.email, input.token);
    return NextResponse.json({ workspaceId: member.workspaceId, role: member.role });
  } catch (error) {
    return errorResponse(error);
  }
}
