import { describe, expect, it } from "vitest";
import { slugify } from "./slug";
import { generateToken, hashToken } from "./tokens";
import { can } from "./permissions";

describe("slugify", () => {
  it("makes URL-safe slugs", () => {
    expect(slugify("Robotics Club 2026!")).toBe("robotics-club-2026");
    expect(slugify("  --  ")).toBe("workspace");
  });
});

describe("invitation tokens", () => {
  it("hashes deterministically and tokens are unique", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toContain("abc");
    expect(generateToken()).not.toBe(generateToken());
  });
});

describe("permissions", () => {
  it("members cannot approve or pay reimbursements", () => {
    expect(can("MEMBER", "expense:create")).toBe(true);
    expect(can("MEMBER", "expense:approve")).toBe(false);
    expect(can("MEMBER", "reimbursement:pay")).toBe(false);
    expect(can("VIEWER", "expense:create")).toBe(false);
    expect(can("FINANCE_MANAGER", "reimbursement:pay")).toBe(true);
  });
});
