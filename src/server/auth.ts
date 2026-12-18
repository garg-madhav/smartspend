import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { db } from "@/lib/db";
import { loginSchema } from "@/lib/validation";
import { emailConfigured } from "./email";

/**
 * Auth.js with email + password for now.
 * Later we can add Google/GitHub OAuth providers here without changing
 * workspace/permission logic — everything downstream only needs session.user.id.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user?.passwordHash) return null;

        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) return null;
        // Once email sending is configured, unverified accounts cannot sign in.
        if (emailConfigured() && !user.emailVerified) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});
