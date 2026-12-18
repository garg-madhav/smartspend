/**
 * Cash-expense verification signals.
 * Honest framing: software cannot prove the exact cash paid. These checks
 * raise the cost of misuse and tell approvers where to look closer.
 * A flag is a prompt to review, never an accusation.
 */

export type VerificationFlag = {
  type:
    | "OVER_FARE_ESTIMATE"
    | "NO_EVIDENCE"
    | "MISSING_JOURNEY"
    | "ROUND_AMOUNT_PATTERN"
    | "FREQUENT_CASH_CLAIMS"
    | "POSSIBLE_DUPLICATE"
    | "RANDOM_CHECK"
    | "VENDOR_AMOUNT_MISMATCH";
  severity: 1 | 2 | 3;
  details: Record<string, unknown>;
};

/** Simple configurable fare estimate: base + per-km. An estimate, not truth. */
export function estimateFarePaise(input: {
  distanceMeters: number;
  basePaise: number;
  perKmPaise: number;
}): number {
  return input.basePaise + Math.round((input.distanceMeters / 1000) * input.perKmPaise);
}

/** Deterministic random-check selection (same expense -> same result). */
export function isRandomCheck(expenseId: string, percent: number): boolean {
  if (percent <= 0) return false;
  let hash = 0;
  for (const ch of expenseId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 100 < percent;
}

export function assessCashExpense(input: {
  expenseId: string;
  claimedPaise: number;
  estimatedFarePaise?: number | null;
  isCash: boolean;
  hasReceipt: boolean;
  isTravel: boolean;
  hasJourney: boolean;
  cashEvidenceThresholdPaise: number;
  submitterCashClaimsLast30Days: number;
  submitterRoundAmountClaimsLast30Days: number;
  possibleDuplicate: boolean;
  randomCheckPercent: number;
  vendorConfirmedPaise?: number | null;
}): VerificationFlag[] {
  const flags: VerificationFlag[] = [];
  if (!input.isCash) return flags;

  if (
    input.estimatedFarePaise &&
    input.claimedPaise > input.estimatedFarePaise * 1.3
  ) {
    flags.push({
      type: "OVER_FARE_ESTIMATE",
      severity: input.claimedPaise > input.estimatedFarePaise * 1.6 ? 3 : 2,
      details: {
        claimedPaise: input.claimedPaise,
        estimatedFarePaise: input.estimatedFarePaise,
      },
    });
  }
  if (!input.hasReceipt && input.claimedPaise >= input.cashEvidenceThresholdPaise) {
    flags.push({
      type: "NO_EVIDENCE",
      severity: 2,
      details: { claimedPaise: input.claimedPaise },
    });
  }
  if (input.isTravel && !input.hasJourney) {
    flags.push({ type: "MISSING_JOURNEY", severity: 1, details: {} });
  }
  if (
    input.claimedPaise % 5000 === 0 &&
    input.submitterRoundAmountClaimsLast30Days >= 4
  ) {
    flags.push({
      type: "ROUND_AMOUNT_PATTERN",
      severity: 2,
      details: { roundClaimsLast30Days: input.submitterRoundAmountClaimsLast30Days },
    });
  }
  if (input.submitterCashClaimsLast30Days >= 10) {
    flags.push({
      type: "FREQUENT_CASH_CLAIMS",
      severity: 1,
      details: { cashClaimsLast30Days: input.submitterCashClaimsLast30Days },
    });
  }
  if (input.possibleDuplicate) {
    flags.push({ type: "POSSIBLE_DUPLICATE", severity: 2, details: {} });
  }
  if (
    input.vendorConfirmedPaise != null &&
    input.vendorConfirmedPaise !== input.claimedPaise
  ) {
    flags.push({
      type: "VENDOR_AMOUNT_MISMATCH",
      severity: 3,
      details: {
        claimedPaise: input.claimedPaise,
        vendorConfirmedPaise: input.vendorConfirmedPaise,
      },
    });
  }
  if (isRandomCheck(input.expenseId, input.randomCheckPercent)) {
    flags.push({ type: "RANDOM_CHECK", severity: 1, details: {} });
  }
  return flags;
}
