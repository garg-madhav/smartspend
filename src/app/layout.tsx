import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = {
  title: "SmartSpend — AI-Powered Expense & Financial Management",
  description:
    "Multi-tenant expense management and small-business finance for clubs, teams, startups and small businesses.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#064e3b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><ServiceWorker />{children}</body>
    </html>
  );
}
