import { NextResponse } from "next/server";
import { sendOtp } from "@/server/otp";
import { errorResponse } from "@/server/api";
export async function POST(request: Request) {
  try {
    const { email } = await request.json();
    if (!email || typeof email !== "string") return NextResponse.json({ error: "Email required" }, { status: 400 });
    return NextResponse.json(await sendOtp(email));
  } catch (error) { return errorResponse(error); }
}
