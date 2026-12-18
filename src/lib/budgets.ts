export type BudgetLevel = "OK" | "WARNING" | "OVER";

export function budgetStatus(limitPaise: number, spentPaise: number) {
  const percentUsed =
    limitPaise > 0 ? Math.round((spentPaise / limitPaise) * 100) : 0;
  const level: BudgetLevel =
    spentPaise > limitPaise ? "OVER" : percentUsed >= 80 ? "WARNING" : "OK";
  return {
    limitPaise,
    spentPaise,
    remainingPaise: limitPaise - spentPaise,
    percentUsed,
    level,
  };
}
