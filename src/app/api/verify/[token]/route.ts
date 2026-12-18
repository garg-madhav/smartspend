import { NextResponse } from "next/server";
import { vendorConfirmSchema } from "@/lib/validation";
import { errorResponse } from "@/server/api";
import { confirmAsVendor } from "@/server/verification";

/** Public: driver/vendor confirms the amount they received. No login. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const input = vendorConfirmSchema.parse(await request.json());
    await confirmAsVendor(token, input.vendorName, input.confirmedAmountPaise);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
