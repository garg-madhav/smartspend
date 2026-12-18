import { createHash, randomBytes } from "node:crypto";

/**
 * Invitation tokens: send the raw token to the invitee, store only its hash.
 * If the database leaks, stored hashes cannot be used as invite links.
 */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
