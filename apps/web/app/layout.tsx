import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Keynaut — Safe production data access",
  description: "Self-hosted, Postgres-only. Scan, mask, JIT-unmask, and export audit evidence.",
};

const FONTS =
  "https://fonts.googleapis.com/css2" +
  "?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,300..800" +
  "&family=Geist:wght@400..700" +
  "&family=Plus+Jakarta+Sans:wght@400;500;600;700;800" +
  "&family=Spline+Sans+Mono:wght@400;500;600" +
  "&display=swap";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link href={FONTS} rel="stylesheet" />
      </head>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
