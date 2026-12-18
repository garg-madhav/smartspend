// Phase 11 pure logic: college events, sponsorships, membership dues.

export function sponsorshipStatus(promisedPaise: number, receivedPaise: number) {
  if (receivedPaise <= 0) return "PROMISED" as const;
  if (receivedPaise >= promisedPaise) return "RECEIVED" as const;
  return "PARTIALLY_RECEIVED" as const;
}

export function dueStatus(amountPaise: number, paidPaise: number, waived = false) {
  if (waived) return "WAIVED" as const;
  if (paidPaise <= 0) return "PENDING" as const;
  if (paidPaise >= amountPaise) return "PAID" as const;
  return "PARTIALLY_PAID" as const;
}

export type EventSummary = {
  budgetPaise: number;
  approvedSpendPaise: number;
  pendingSpendPaise: number;
  sponsorshipPromisedPaise: number;
  sponsorshipReceivedPaise: number;
  /** Received sponsorship minus approved spend. Negative = club funds cover it. */
  netPaise: number;
  budgetUsedPercent: number;
  overBudget: boolean;
};

export function eventSummary(input: {
  budgetPaise: number;
  expenses: { status: string; claimedAmountPaise: number; approvedAmountPaise: number | null }[];
  sponsorships: { promisedPaise: number; receivedPaise: number }[];
}): EventSummary {
  const approvedSpendPaise = input.expenses.reduce(
    (s, e) => s + (e.approvedAmountPaise ?? 0),
    0,
  );
  const pendingSpendPaise = input.expenses
    .filter((e) => e.status === "PENDING")
    .reduce((s, e) => s + e.claimedAmountPaise, 0);
  const sponsorshipPromisedPaise = input.sponsorships.reduce((s, x) => s + x.promisedPaise, 0);
  const sponsorshipReceivedPaise = input.sponsorships.reduce((s, x) => s + x.receivedPaise, 0);
  return {
    budgetPaise: input.budgetPaise,
    approvedSpendPaise,
    pendingSpendPaise,
    sponsorshipPromisedPaise,
    sponsorshipReceivedPaise,
    netPaise: sponsorshipReceivedPaise - approvedSpendPaise,
    budgetUsedPercent:
      input.budgetPaise > 0 ? Math.round((approvedSpendPaise / input.budgetPaise) * 100) : 0,
    overBudget: input.budgetPaise > 0 && approvedSpendPaise > input.budgetPaise,
  };
}

export function duesSummary(dues: { amountPaise: number; paidPaise: number; status: string }[]) {
  const active = dues.filter((d) => d.status !== "WAIVED");
  return {
    totalDuePaise: active.reduce((s, d) => s + d.amountPaise, 0),
    collectedPaise: active.reduce((s, d) => s + Math.min(d.paidPaise, d.amountPaise), 0),
    pendingMembers: active.filter((d) => d.paidPaise < d.amountPaise).length,
    paidMembers: active.filter((d) => d.paidPaise >= d.amountPaise).length,
  };
}
