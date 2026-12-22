import type { Metadata, Viewport } from "next";
import { Figtree, Geist_Mono } from "next/font/google";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "QubiraFact — Facturación Electrónica SUNAT Perú",
    template: "%s · QubiraFact",
  },
  description:
    "Sistema de facturación electrónica SUNAT (UBL 2.1) con soporte completo para RUC 10 (NRUS, RER, RMT y Régimen General).",
};

export const viewport: Viewport = {
  themeColor: "#301735",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${figtree.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
