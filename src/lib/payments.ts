/** Pure approval/allocation rules — unit-tested, reused by server services. */

export type ApprovalDecision = "APPROVED" | "PARTIALLY_APPROVED" | "REJECTED";

export function approvalStatus(
  claimedPaise: number,
  approvedPaise: number,
): ApprovalDecision {
  if (approvedPaise <= 0) return "REJECTED";
  if (approvedPaise >= claimedPaise) return "APPROVED";
  return "PARTIALLY_APPROVED";
}

/**
 * Allocations for an expense may not exceed its claimed amount in total.
 * Example: ₹1,000 expense paid ₹600 cash by Meera + ₹400 UPI by Arjun = OK.
 * Adding another ₹1 = not OK.
 */
export function validateAllocations(input: {
  claimedPaise: number;
  alreadyAllocatedPaise: number;
  newAllocationPaise: number[];
}): { ok: true; totalAllocatedPaise: number } | { ok: false; error: string } {
  if (input.newAllocationPaise.some((a) => !Number.isSafeInteger(a) || a <= 0)) {
    return { ok: false, error: "Each allocation must be a positive amount" };
  }
  const total =
    input.alreadyAllocatedPaise +
    input.newAllocationPaise.reduce((sum, a) => sum + a, 0);
  if (total > input.claimedPaise) {
    return {
      ok: false,
      error: "Allocations exceed the claimed amount for this expense",
    };
  }
  return { ok: true, totalAllocatedPaise: total };
}

/**
 * What a member is owed for one expense, before Phase 4 reimbursement payments:
 * capped at the approved amount, shared in proportion to personal payments.
 * Simple case: one payer -> min(approved, personally paid).
 */
export function personallyPaidPaise(
  allocations: { source: string; payerUserId: string | null; amountPaise: number }[],
  userId: string,
): number {
  return allocations
    .filter((a) => a.source === "PERSONAL" && a.payerUserId === userId)
    .reduce((sum, a) => sum + a.amountPaise, 0);
}
