import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartSpend — AI-Powered Expense & Financial Management",
  description:
    "Multi-tenant expense management and small-business finance for clubs, teams, startups and small businesses.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
