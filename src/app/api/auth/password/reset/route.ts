import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/validation";
import { resetPassword } from "@/server/password-reset";
import { errorResponse } from "@/server/api";

export async function POST(request: Request) {
  try {
    const input = resetPasswordSchema.parse(await request.json());
    return NextResponse.json(await resetPassword(input.email, input.code, input.newPassword));
  } catch (error) {
    return errorResponse(error);
  }
}
