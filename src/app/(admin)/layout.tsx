import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";

// Geist Mono queda aislada exclusivamente al portal privado (sin cargarse en rutas públicas)
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "block",
  preload: false,
});

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className={geistMono.variable}>{children}</div>;
}
