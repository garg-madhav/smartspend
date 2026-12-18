import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { setMyUpiId } from "@/server/phase12";
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  try { return NextResponse.json(await setMyUpiId(session.user.id, String(body.upiId ?? ""))); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Invalid UPI ID" }, { status: 400 }); }
}
