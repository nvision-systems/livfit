import type { Metadata, Viewport } from "next";
import { Outfit, Audiowide, JetBrains_Mono, Baloo_Thambi_2 } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const fontSans = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const fontTamil = Baloo_Thambi_2({
  subsets: ["tamil", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tamil",
  display: "swap",
});

const fontLogo = Audiowide({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-logo",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LivFit Patient Portal",
  description: "Monitor your health, diet, and progress",
};

import { Toaster } from "@livfit/ui";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontTamil.variable} ${fontLogo.variable} ${fontMono.variable}`}>
      <body className="font-sans text-base leading-relaxed antialiased min-h-screen bg-slate-50/50">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
