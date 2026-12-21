import type { Metadata } from "next";
import { AppProviders } from "@/components/app-providers";
import { Cormorant_Garamond, Titillium_Web } from "next/font/google";
import type { ReactNode } from "react";
import { TemaClaro } from "@/components/tema-claro";
import { SCRIPT_TEMA_CLARO } from "@/lib/tema";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["500"],
});

// Titillium Web para todo el portal, cifras incluidas (con tabular-nums): decisión del dueño,
// 2026-12-21 (propuesta de diseño). No tiene peso 500. Cormorant queda para la landing.
const titillium = Titillium_Web({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "600", "700"],
});

const fontVars = `${cormorant.variable} ${titillium.variable}`;

export const metadata: Metadata = {
  title: "Cifra · CFO virtual",
  description: "Cifra · CFO virtual. Tus cifras, en claro.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={fontVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_CLARO }} />
      </head>
      <body className={`${fontVars} font-sans antialiased tracking-[-0.01em]`}>
        <TemaClaro />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
