import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MirchiIQ — Telugu-First Guntur Chilli Decision Tool",
  description:
    "Deadline-aware sell-vs-store calculator, wet-basis drying log, warehouse credit timing check, and buyer QR passport for Guntur chilli growers.",
  manifest: "/manifest.json"
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#113127"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="te">
      <body className="min-h-screen bg-[#FAF8F4] text-[#1A1F1C] antialiased">
        {children}
      </body>
    </html>
  );
}
