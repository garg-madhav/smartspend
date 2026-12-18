import { errorResponse, requireUser } from "@/server/api";
import { exportExpensesCsv } from "@/server/reports";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const user = await requireUser();
    const { workspaceId } = await params;
    const csv = await exportExpensesCsv(user.id, workspaceId);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="smartspend-expenses.csv"',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
