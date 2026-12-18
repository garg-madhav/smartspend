import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  // Booleans only, never secret values: lets us confirm from outside that
  // the Python backend and OTP email are wired up after a redeploy.
  const wiring = {
    python: Boolean(process.env.PYTHON_API_URL),
    email: Boolean(process.env.RESEND_API_KEY),
  };
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, database: "reachable", ...wiring });
  } catch {
    return NextResponse.json(
      { ok: false, database: "unreachable", ...wiring },
      { status: 503 },
    );
  }
}
