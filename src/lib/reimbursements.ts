/**
 * Reimbursement shares.
 * Rule: the approved amount is shared in proportion to who funded the claim.
 * - Claim ₹200, Arjun paid ₹200 personally, approved ₹150 -> Arjun owed ₹150.
 * - Claim ₹1,000, Meera ₹600 personal + ₹400 workspace, approved ₹800
 *   -> Meera owed ₹480 (800 * 600/1000); workspace absorbs the rest.
 * Integer paise throughout; rounding remainder goes to the largest payer so
 * shares sum exactly.
 */
export function reimbursementShares(input: {
  claimedPaise: number;
  approvedPaise: number;
  allocations: { source: string; payerUserId: string | null; amountPaise: number }[];
}): { beneficiaryUserId: string; amountPaise: number }[] {
  if (input.claimedPaise <= 0 || input.approvedPaise <= 0) return [];

  const personalByUser = new Map<string, number>();
  for (const a of input.allocations) {
    if (a.source === "PERSONAL" && a.payerUserId) {
      personalByUser.set(a.payerUserId, (personalByUser.get(a.payerUserId) ?? 0) + a.amountPaise);
    }
  }
  const personalTotal = [...personalByUser.values()].reduce((s, v) => s + v, 0);
  if (personalTotal === 0) return [];

  const totalDue = Math.round((input.approvedPaise * personalTotal) / input.claimedPaise);
  const shares = [...personalByUser.entries()].map(([beneficiaryUserId, paid]) => ({
    beneficiaryUserId,
    paid,
    amountPaise: Math.floor((input.approvedPaise * paid) / input.claimedPaise),
  }));
  let remainder = totalDue - shares.reduce((s, x) => s + x.amountPaise, 0);
  shares.sort((a, b) => b.paid - a.paid);
  for (const share of shares) {
    if (remainder <= 0) break;
    share.amountPaise += 1;
    remainder -= 1;
  }
  return shares
    .filter((s) => s.amountPaise > 0)
    .map(({ beneficiaryUserId, amountPaise }) => ({ beneficiaryUserId, amountPaise }));
}

export function reimbursementStatus(amountPaise: number, paidPaise: number) {
  if (paidPaise <= 0) return "PENDING" as const;
  if (paidPaise < amountPaise) return "PARTIALLY_PAID" as const;
  return "PAID" as const;
}

/** Remaining cash to account for: advance - confirmed spent - confirmed returned. */
export function advanceRemainingPaise(input: {
  advancePaise: number;
  settlements: { amountPaise: number; status: string }[];
}): number {
  const confirmed = input.settlements
    .filter((s) => s.status === "CONFIRMED")
    .reduce((sum, s) => sum + s.amountPaise, 0);
  return input.advancePaise - confirmed;
}
