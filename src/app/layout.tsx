import type { Metadata } from "next";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = {
  title: "SmartSpend — AI-Powered Expense & Financial Management",
  description:
    "Multi-tenant expense management and small-business finance for clubs, teams, startups and small businesses.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><ServiceWorker />{children}</body>
    </html>
  );
}
