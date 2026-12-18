import { NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation";
import { requestPasswordReset } from "@/server/password-reset";
import { errorResponse } from "@/server/api";

export async function POST(request: Request) {
  try {
    const input = forgotPasswordSchema.parse(await request.json());
    return NextResponse.json(await requestPasswordReset(input.email));
  } catch (error) {
    return errorResponse(error);
  }
}
