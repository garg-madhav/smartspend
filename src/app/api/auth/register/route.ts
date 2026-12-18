import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { registerSchema } from "@/lib/validation";
import { errorResponse, } from "@/server/api";
import { HttpError } from "@/server/workspaces";
import { sendOtp } from "@/server/otp";

export async function POST(request: Request) {
  try {
    const input = registerSchema.parse(await request.json());
    const existing = await db.user.findUnique({ where: { email: input.email } });
    if (existing) throw new HttpError(409, "An account with this email already exists");

    const user = await db.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: await bcrypt.hash(input.password, 12),
      },
      select: { id: true, email: true, name: true },
    });
    const otp = await sendOtp(user.email).catch(() => ({ sent: false, devCode: undefined }));
    return NextResponse.json({ user, otpSent: otp.sent, devCode: otp.devCode }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
