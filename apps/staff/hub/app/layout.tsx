import type { Metadata } from "next";
import { Outfit, Audiowide, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fontSans = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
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
  title: "LivFit Staff Hub",
  description: "Unified healthcare monitoring and management platform",
};

import { Toaster } from "@livfit/ui";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontLogo.variable} ${fontMono.variable}`}>
      <body className="font-sans text-[15px] leading-relaxed antialiased min-h-screen bg-slate-50/50">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
