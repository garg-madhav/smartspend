import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyOtp } from "@/server/otp";
import { errorResponse } from "@/server/api";
export async function POST(request: Request) {
  try {
    const { email, code } = await request.json();
    await verifyOtp(String(email ?? ""), String(code ?? ""));
    await db.user.updateMany({ where: { email: String(email).trim().toLowerCase() }, data: { emailVerified: new Date() } });
    return NextResponse.json({ verified: true });
  } catch (error) { return errorResponse(error); }
}
