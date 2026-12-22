import type { MetadataRoute } from "next";
import { ICON_CACHE_VERSION, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "jpjp.cl",
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "browser",
    background_color: "#fbfbf9",
    theme_color: "#0e0e0e",
    lang: "es-CL",
    icons: [
      {
        src: `/icon-192.png?${ICON_CACHE_VERSION}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/icon-512.png?${ICON_CACHE_VERSION}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/icon.svg?${ICON_CACHE_VERSION}`,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
