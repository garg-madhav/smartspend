import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "./auth";
import { HttpError } from "./workspaces";

/** Require a logged-in user for an API route; returns their id/email. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new HttpError(401, "Please sign in");
  return { id: session.user.id, email: session.user.email ?? "" };
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
