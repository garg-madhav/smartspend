/**
 * Money is ALWAYS stored as integer minor units (paise for INR).
 * ₹150.50 is stored as 15050. Never use floating-point for money maths.
 */
export type Paise = number;

export function assertPaise(value: number): Paise {
  if (!Number.isSafeInteger(value)) {
    throw new Error("Money must be an integer number of paise");
  }
  return value;
}

/** Parse a user-entered rupee string like "1,250.50" into paise. */
export function rupeesToPaise(input: string): Paise {
  const cleaned = input.trim().replace(/,/g, "").replace(/^₹/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error("Enter an amount like 250 or 250.50");
  }
  const [rupees, fraction = ""] = cleaned.split(".");
  return assertPaise(Number(rupees) * 100 + Number(fraction.padEnd(2, "0")));
}

export function formatINR(paise: Paise): string {
  assertPaise(paise);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(paise / 100);
}

/**
 * Amount still owed to a member.
 * Approval decides what is accepted; reimbursement decides what was paid back.
 * They are different things, so this uses the APPROVED amount, not the claim.
 */
export function reimbursementDuePaise(input: {
  approvedPaise: Paise;
  personallyPaidPaise: Paise;
  alreadyReimbursedPaise: Paise;
}): Paise {
  const owed = Math.min(input.approvedPaise, input.personallyPaidPaise);
  return Math.max(0, owed - input.alreadyReimbursedPaise);
}

/** Remaining cash from an advance: given - spent from it - returned. */
export function cashAdvanceRemainingPaise(input: {
  advancePaise: Paise;
  spentPaise: Paise;
  returnedPaise: Paise;
}): Paise {
  return input.advancePaise - input.spentPaise - input.returnedPaise;
}
