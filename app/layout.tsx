import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Telugu } from "next/font/google";
import { AppProvider } from "@/components/AppContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

const notoTelugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-telugu",
  display: "swap"
});

export const metadata: Metadata = {
  title: "MirchiIQ — Every Bag Matters",
  description:
    "Agricultural decision intelligence for Guntur chilli growers, cold-storage operators, and FPOs. Telugu-first sell-vs-store arithmetic, drying monitor, and digital lot passports.",
  manifest: "/manifest.json"
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#164A38"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="te" className={`${inter.variable} ${notoTelugu.variable}`}>
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
