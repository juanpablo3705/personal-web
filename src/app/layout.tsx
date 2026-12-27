import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { PublicShell } from "@/components/layout/PublicShell";
import {
  buildAlternates,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_URL,
  SITE_DESCRIPTION,
  SITE_ICONS,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  icons: SITE_ICONS,
  alternates: buildAlternates("/"),
  openGraph: {
    type: "website",
    locale: "es_CL",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE_URL],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const INIT_THEME_AND_FONTS_SCRIPT = `(function(){try{var r=document.documentElement,p=window.location.pathname;if(p==="/"||p.indexOf("/proyectos/")===0||p.indexOf("/blog/")===0){r.classList.add("canvas-inverted");}function show(){if(p==="/"&&window.scrollY>window.innerHeight*0.5){r.classList.remove("canvas-inverted");}r.classList.add("fonts-ready");}if(document.fonts&&document.fonts.load){var t=setTimeout(show,2500);Promise.all([document.fonts.load('400 16px "AvenirLT-Roman"'),document.fonts.load('800 16px "Avenir LT 85 Heavy"'),document.fonts.ready]).then(function(){clearTimeout(t);show();}).catch(function(){clearTimeout(t);show();});}else{show();}}catch(e){document.documentElement.classList.add("fonts-ready");}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Precarga prioritaria de las dos fuentes oficiales Avenir auto-alojadas
  preload("/fonts/AvenirLTStd-Roman.woff", {
    as: "font",
    type: "font/woff",
    crossOrigin: "anonymous",
  });
  preload("/fonts/AvenirLTStd-Heavy.woff", {
    as: "font",
    type: "font/woff",
    crossOrigin: "anonymous",
  });

  return (
    <html lang="es" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: INIT_THEME_AND_FONTS_SCRIPT }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--theme-bg)] text-[var(--theme-fg)]">
        <PublicShell>{children}</PublicShell>
      </body>
    </html>
  );
}
