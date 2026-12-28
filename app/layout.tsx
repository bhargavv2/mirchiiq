import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, Noto_Sans_Telugu } from "next/font/google";
import { AppProvider } from "@/components/AppContext";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap"
});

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
    "Post-harvest decision intelligence for Guntur chilli farmers, cold-storage operators, and FPOs. Telugu-first sell-vs-store arithmetic, drying monitor, and digital lot passports.",
  manifest: "/manifest.json"
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F3" },
    { media: "(prefers-color-scheme: dark)", color: "#101512" }
  ]
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="te"
      className={`${instrumentSerif.variable} ${inter.variable} ${notoTelugu.variable}`}
    >
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)] antialiased">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
