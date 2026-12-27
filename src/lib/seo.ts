import type { Metadata } from "next";
import type { Post } from "@/lib/types/database";

export const SITE_URL = "https://jpjp.cl";
export const SITE_NAME = "Juan Pablo Oyanedel";
const SITE_AUTHOR_NAME = "Juan Pablo Oyanedel";
export const SITE_TITLE =
  "Juan Pablo Oyanedel / Proyectos, Blog, Ideas y Contacto";
export const SITE_DESCRIPTION =
  "Portafolio de proyectos, blog y perfil profesional.";

export const ICON_CACHE_VERSION = "v=jpjp";

export const DEFAULT_OG_IMAGE_PATH = `/og-image.png?${ICON_CACHE_VERSION}`;
export const DEFAULT_OG_IMAGE_URL = `${SITE_URL}${DEFAULT_OG_IMAGE_PATH}`;
export const DEFAULT_OG_IMAGE = {
  url: DEFAULT_OG_IMAGE_URL,
  width: 1200,
  height: 630,
  alt: SITE_TITLE,
  type: "image/png",
} as const;

export const SITE_ICONS = {
  shortcut: [{ url: `/favicon.ico?${ICON_CACHE_VERSION}`, type: "image/x-icon" }],
  icon: [
    {
      url: `/favicon.ico?${ICON_CACHE_VERSION}`,
      sizes: "any",
      type: "image/x-icon",
    },
    {
      url: `/favicon-16x16.png?${ICON_CACHE_VERSION}`,
      sizes: "16x16",
      type: "image/png",
    },
    {
      url: `/favicon-32x32.png?${ICON_CACHE_VERSION}`,
      sizes: "32x32",
      type: "image/png",
    },
    {
      url: `/favicon-48x48.png?${ICON_CACHE_VERSION}`,
      sizes: "48x48",
      type: "image/png",
    },
    {
      url: `/icon.svg?${ICON_CACHE_VERSION}`,
      sizes: "any",
      type: "image/svg+xml",
    },
  ],
  apple: [
    {
      url: `/apple-icon.png?${ICON_CACHE_VERSION}`,
      sizes: "180x180",
      type: "image/png",
    },
  ],
} satisfies NonNullable<Metadata["icons"]>;

const RSS_FEED_PATH = "/blog/rss.xml";
export const RSS_FEED_URL = `${SITE_URL}${RSS_FEED_PATH}`;
const RSS_FEED_TITLE = "Blog — Juan Pablo Oyanedel (RSS)";
export const BLOG_DESCRIPTION =
  "Notas, ensayos y apuntes sobre programación, sistemas y diseño.";

const RSS_ALTERNATE_TYPES: NonNullable<
  NonNullable<Metadata["alternates"]>["types"]
> = {
  "application/rss+xml": [
    {
      url: RSS_FEED_URL,
      title: RSS_FEED_TITLE,
    },
  ],
};

export function buildAlternates(
  canonical: string
): NonNullable<Metadata["alternates"]> {
  return {
    canonical,
    types: RSS_ALTERNATE_TYPES,
  };
}

export function buildSectionMetadata(
  path: string,
  description: string
): Metadata {
  const canonicalUrl = `${SITE_URL}${path}`;
  return {
    description,
    alternates: buildAlternates(path),
    openGraph: {
      type: "website",
      locale: "es_CL",
      siteName: SITE_NAME,
      title: SITE_TITLE,
      description,
      url: canonicalUrl,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_TITLE,
      description,
      images: [DEFAULT_OG_IMAGE_URL],
    },
  };
}

function resolveSafeAbsoluteMediaUrl(
  rawUrl: string | null | undefined
): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return `${SITE_URL}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getPostCanonicalPath(
  type: Post["type"],
  slug: string
): string {
  const basePath = type === "blog" ? "/blog" : "/proyectos";
  return `${basePath}/${encodeURIComponent(slug)}`;
}

export function getPostCanonicalUrl(type: Post["type"], slug: string): string {
  return `${SITE_URL}${getPostCanonicalPath(type, slug)}`;
}

/**
 * Metadatos enriquecidos para rutas directas /proyectos/[slug] y /blog/[slug].
 * Mantiene siempre intacto el <title> de pestaña unificado del sitio.
 */
export function buildPostMetadata(post: Post): Metadata {
  const canonicalUrl = getPostCanonicalUrl(post.type, post.slug);
  const description = post.summary?.trim() || SITE_DESCRIPTION;
  const imageUrl = resolveSafeAbsoluteMediaUrl(post.thumbnail_url);

  return {
    title: SITE_TITLE,
    description,
    alternates: buildAlternates(canonicalUrl),
    openGraph: {
      type: "article",
      locale: "es_CL",
      siteName: SITE_NAME,
      title: post.title,
      description,
      url: canonicalUrl,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at,
      authors: [SITE_AUTHOR_NAME],
      images: imageUrl
        ? [{ url: imageUrl, alt: post.title }]
        : [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: imageUrl ? [imageUrl] : [DEFAULT_OG_IMAGE_URL],
    },
  };
}

/**
 * Serializa datos JSON-LD escapando '<' como '\\u003c' (más separadores de línea
 * Unicode) para evitar ruptura de etiquetas </script> o inyección XSS.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildPersonJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: SITE_AUTHOR_NAME,
    jobTitle: "Analista Programador",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    sameAs: ["https://github.com/juanpablo3705"],
    knowsLanguage: ["es", "en"],
    alumniOf: [
      {
        "@type": "EducationalOrganization",
        name: "DUOC UC, Sede Viña del Mar",
      },
      {
        "@type": "EducationalOrganization",
        name: "Pontificia Universidad Católica de Valparaíso",
      },
    ],
  };
}

export function buildPostJsonLd(post: Post): Record<string, unknown> {
  const canonicalUrl = getPostCanonicalUrl(post.type, post.slug);
  const description = post.summary?.trim() || SITE_DESCRIPTION;
  const imageUrl = resolveSafeAbsoluteMediaUrl(post.thumbnail_url);

  return {
    "@context": "https://schema.org",
    "@type": post.type === "blog" ? "BlogPosting" : "CreativeWork",
    headline: post.title,
    name: post.title,
    description,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    datePublished: post.created_at,
    dateModified: post.updated_at,
    inLanguage: "es",
    author: {
      "@type": "Person",
      name: SITE_AUTHOR_NAME,
      url: SITE_URL,
    },
    ...(imageUrl ? { image: [imageUrl] } : {}),
  };
}

/**
 * Escapa caracteres especiales de XML 1.0 y elimina caracteres de control no
 * permitidos por la especificación XML.
 */
export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function formatRssDate(dateInput: string | Date): string | null {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toUTCString();
}

export type RssFeedPost = Pick<
  Post,
  "title" | "slug" | "summary" | "created_at" | "updated_at"
>;

export function buildBlogRssXml(
  posts: readonly RssFeedPost[],
  fallbackBuildDate: Date = new Date()
): string {
  const latestTimestamp =
    posts[0]?.updated_at || posts[0]?.created_at || fallbackBuildDate;
  const lastBuildDate =
    formatRssDate(latestTimestamp) ?? fallbackBuildDate.toUTCString();

  const itemsXml = posts
    .map((post) => {
      const link = getPostCanonicalUrl("blog", post.slug);
      const description = post.summary?.trim() || post.title;
      const pubDate = formatRssDate(post.created_at);

      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        ...(pubDate ? [`      <pubDate>${pubDate}</pubDate>`] : []),
        `      <description>${escapeXml(description)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(`${SITE_NAME} — Blog`)}</title>`,
    `    <link>${SITE_URL}/blog</link>`,
    `    <description>${escapeXml(BLOG_DESCRIPTION)}</description>`,
    "    <language>es-CL</language>",
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `    <atom:link href="${RSS_FEED_URL}" rel="self" type="application/rss+xml" />`,
    ...(itemsXml ? [itemsXml] : []),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
