// Phase 10 pure logic: expense splits, recurring schedules, policy limits.

/** Split an amount equally; remainder paise go to the first members. */
export function equalShares(totalPaise: number, memberCount: number): number[] {
  if (memberCount <= 0) return [];
  const base = Math.floor(totalPaise / memberCount);
  const remainder = totalPaise - base * memberCount;
  return Array.from({ length: memberCount }, (_, i) => base + (i < remainder ? 1 : 0));
}

export type Balance = { userId: string; owedToThemPaise: number; theyOwePaise: number; netPaise: number };

/**
 * Settle-up balances: payer fronted the money, split members owe shares.
 * Net positive = should receive money; negative = should pay.
 */
export function settleUpBalances(
  splits: { payerId: string; userId: string; sharePaise: number; status: string }[],
): Balance[] {
  const map = new Map<string, Balance>();
  const get = (id: string) => {
    if (!map.has(id)) map.set(id, { userId: id, owedToThemPaise: 0, theyOwePaise: 0, netPaise: 0 });
    return map.get(id)!;
  };
  for (const s of splits) {
    if (s.status !== "OPEN" || s.payerId === s.userId) continue;
    get(s.payerId).owedToThemPaise += s.sharePaise;
    get(s.userId).theyOwePaise += s.sharePaise;
  }
  for (const b of map.values()) b.netPaise = b.owedToThemPaise - b.theyOwePaise;
  return [...map.values()].sort((a, b) => b.netPaise - a.netPaise);
}

export function nextRunDate(from: Date, frequency: "WEEKLY" | "MONTHLY" | "YEARLY"): Date {
  const d = new Date(from);
  if (frequency === "WEEKLY") d.setDate(d.getDate() + 7);
  else if (frequency === "MONTHLY") d.setMonth(d.getMonth() + 1);
  else d.setFullYear(d.getFullYear() + 1);
  return d;
}

export function isOverPolicyLimit(claimedPaise: number, limitPaise: number | null | undefined): boolean {
  return limitPaise != null && limitPaise > 0 && claimedPaise > limitPaise;
}
