import type { Metadata } from "next";
import { AppProviders } from "@/components/app-providers";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import type { ReactNode } from "react";
import { TemaClaro } from "@/components/tema-claro";
import { SCRIPT_TEMA_CLARO } from "@/lib/tema";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["500"],
});

// Manrope para todo el portal, cifras incluidas (con tabular-nums): decisión del dueño, 2026-12-21.
// Cormorant queda para los titulares editoriales de la landing.
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const fontVars = `${cormorant.variable} ${manrope.variable}`;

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
