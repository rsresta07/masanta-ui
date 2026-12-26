import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { Providers } from "./providers";
import { PwaRegister } from "../components/PwaRegister";
import { CATCH_INSTALL_PROMPT } from "../lib/installPrompt";

export const metadata: Metadata = {
  title: "Masanta",
  description:
    "Budget tracking by Nepali or English month, bank balances, and next-month expense prediction",
  applicationName: "Masanta",
  appleWebApp: { capable: true, title: "Masanta", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The keyboard shrinks the page instead of covering the sheet.
  interactiveWidget: "resizes-content",
  // Same as --background, so the phone's status bar blends in.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ecf5ef" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1512" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-dvh flex flex-col bg-background text-foreground font-sans">
        <Script id="install-prompt" strategy="beforeInteractive">
          {CATCH_INSTALL_PROMPT}
        </Script>
        <Providers>{children}</Providers>
        <PwaRegister />
      </body>
    </html>
  );
}
