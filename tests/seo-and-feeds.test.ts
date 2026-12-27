import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "@/lib/types/database";

const {
  createPublicSupabaseClientMock,
  getPublishedCatalogForSlugMock,
} = vi.hoisted(() => ({
  createPublicSupabaseClientMock: vi.fn(),
  getPublishedCatalogForSlugMock: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  createPublicSupabaseClient: createPublicSupabaseClientMock,
}));

vi.mock("@/components/ui/post-queries", () => ({
  getPublishedCatalogForSlug: getPublishedCatalogForSlugMock,
}));

import { generateMetadata as generateBlogPostMetadata } from "@/app/(public)/blog/[slug]/page";
import { generateMetadata as generateProjectPostMetadata } from "@/app/(public)/proyectos/[slug]/page";
import { GET as getBlogRss } from "@/app/blog/rss.xml/route";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap, { getStaticSitemapEntries } from "@/app/sitemap";
import {
  buildBlogRssXml,
  buildPersonJsonLd,
  buildPostJsonLd,
  buildPostMetadata,
  buildSectionMetadata,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_URL,
  escapeXml,
  formatRssDate,
  ICON_CACHE_VERSION,
  RSS_FEED_URL,
  serializeJsonLd,
  SITE_DESCRIPTION,
  SITE_ICONS,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/seo";

const SAMPLE_BLOG_POST: Post = {
  id: "11111111-1111-4111-8111-111111111111",
  type: "blog",
  status: "published",
  title: "Arquitectura <script>alert(1)</script> & Sistemas",
  slug: "arquitectura-y-sistemas",
  summary: "Resumen técnico con caracteres <especiales> & comillas \"dobles\".",
  thumbnail_url:
    "https://demo.supabase.co/storage/v1/object/public/media/portada.png",
  content: "<p>Contenido</p>",
  created_at: "2026-12-10T15:00:00.000Z",
  updated_at: "2026-12-12T18:30:00.000Z",
};

const SAMPLE_PROJECT_POST: Post = {
  ...SAMPLE_BLOG_POST,
  id: "22222222-2222-4222-8222-222222222222",
  type: "project",
  title: "Sistema de Diseño Suizo",
  slug: "sistema-diseno-suizo",
  summary: null,
  thumbnail_url: "javascript:alert(1)",
};

describe("SEO técnico: JSON-LD seguro y metadatos dinámicos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("serializa JSON-LD escapando '</script>' y separadores de línea sin corromper el JSON", () => {
    const payload = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Prueba </script><script>alert('xss')</script> <!-- comentario -->",
      note: "linea1\u2028linea2\u2029linea3",
    };

    const serialized = serializeJsonLd(payload);

    expect(serialized).not.toContain("</script");
    expect(serialized).not.toContain("<script");
    expect(serialized).not.toContain("<!--");
    expect(serialized).toContain("\\u003c/script>");
    expect(serialized).not.toContain("\u2028");
    expect(serialized).not.toContain("\u2029");
    expect(JSON.parse(serialized)).toEqual(payload);
  });

  it("genera JSON-LD de Person, BlogPosting y CreativeWork validando URLs de imagen", () => {
    const person = buildPersonJsonLd();
    expect(person["@type"]).toBe("Person");
    expect(person["url"]).toBe(SITE_URL);
    expect(person["email"]).toBeUndefined();

    const blogLd = buildPostJsonLd(SAMPLE_BLOG_POST);
    expect(blogLd["@type"]).toBe("BlogPosting");
    expect(blogLd["url"]).toBe(`${SITE_URL}/blog/arquitectura-y-sistemas`);
    expect(blogLd["image"]).toEqual([SAMPLE_BLOG_POST.thumbnail_url]);

    const projectLd = buildPostJsonLd(SAMPLE_PROJECT_POST);
    expect(projectLd["@type"]).toBe("CreativeWork");
    expect(projectLd["url"]).toBe(`${SITE_URL}/proyectos/sistema-diseno-suizo`);
    expect(projectLd["image"]).toBeUndefined();
  });

  it("genera metadatos Open Graph / Twitter Cards manteniendo intacto el <title> unificado", async () => {
    const meta = buildPostMetadata(SAMPLE_BLOG_POST);
    expect(meta.title).toBe(SITE_TITLE);
    expect(meta.description).toBe(SAMPLE_BLOG_POST.summary);
    expect(meta.alternates?.canonical).toBe(
      `${SITE_URL}/blog/arquitectura-y-sistemas`
    );
    expect(meta.alternates?.types).toBeDefined();
    expect(meta.openGraph).toMatchObject({
      type: "article",
      url: `${SITE_URL}/blog/arquitectura-y-sistemas`,
      title: SAMPLE_BLOG_POST.title,
      images: [
        {
          url: SAMPLE_BLOG_POST.thumbnail_url,
          alt: SAMPLE_BLOG_POST.title,
        },
      ],
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: SAMPLE_BLOG_POST.title,
      images: [SAMPLE_BLOG_POST.thumbnail_url],
    });

    // Proyecto sin summary ni thumbnail seguro degrada limpiamente a la tarjeta OG por defecto sin imágenes inseguras
    const projectMeta = buildPostMetadata(SAMPLE_PROJECT_POST);
    expect(projectMeta.title).toBe(SITE_TITLE);
    expect(projectMeta.description).toBe(SITE_DESCRIPTION);
    expect(projectMeta.openGraph?.images).toEqual([DEFAULT_OG_IMAGE]);
    expect(projectMeta.twitter?.images).toEqual([DEFAULT_OG_IMAGE_URL]);

    // Secciones públicas incluyen también la tarjeta OG/Twitter oficial 1200x630
    const sectionMeta = buildSectionMetadata("/blog", "Descripción blog");
    expect(sectionMeta.openGraph?.images).toEqual([DEFAULT_OG_IMAGE]);
    expect(sectionMeta.twitter?.images).toEqual([DEFAULT_OG_IMAGE_URL]);

    // generateMetadata en rutas dinámicas reutiliza la consulta cacheada por slug
    getPublishedCatalogForSlugMock.mockResolvedValueOnce({
      targetPost: SAMPLE_BLOG_POST,
      catalog: {
        posts: [SAMPLE_BLOG_POST],
        totalCount: 1,
        currentPage: 1,
        totalPages: 1,
        hasPrevPage: false,
        hasNextPage: false,
      },
    });
    const blogRouteMeta = await generateBlogPostMetadata({
      params: Promise.resolve({ slug: SAMPLE_BLOG_POST.slug }),
    });
    expect(getPublishedCatalogForSlugMock).toHaveBeenCalledWith(
      "blog",
      SAMPLE_BLOG_POST.slug
    );
    expect(blogRouteMeta.title).toBe(SITE_TITLE);

    getPublishedCatalogForSlugMock.mockResolvedValueOnce(null);
    const missingProjectMeta = await generateProjectPostMetadata({
      params: Promise.resolve({ slug: "inexistente" }),
    });
    expect(missingProjectMeta).toEqual({});
  });
});

describe("SEO técnico: robots.ts y sitemap.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("robots.ts habilita rastreo público, bloquea rutas privadas del CMS y declara sitemap", () => {
    const result = robots();
    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(result.host).toBe(SITE_URL);
    expect(result.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/login", "/dashboard", "/dashboard/"],
    });
  });

  it("sitemap.ts incluye rutas estáticas más publicaciones published de Supabase con lastModified", async () => {
    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          type: "project",
          slug: "proyecto-uno",
          updated_at: "2026-12-15T10:00:00.000Z",
          created_at: "2026-12-01T10:00:00.000Z",
        },
        {
          type: "blog",
          slug: "nota-uno",
          updated_at: "2026-12-18T12:00:00.000Z",
          created_at: "2026-12-02T12:00:00.000Z",
        },
      ],
      error: null,
    });
    const eqMock = vi.fn(() => ({ order: orderMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    const fromMock = vi.fn(() => ({ select: selectMock }));
    createPublicSupabaseClientMock.mockReturnValueOnce({ from: fromMock });

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toEqual([
      SITE_URL,
      `${SITE_URL}/proyectos`,
      `${SITE_URL}/blog`,
      `${SITE_URL}/ideas`,
      `${SITE_URL}/contacto`,
      `${SITE_URL}/proyectos/proyecto-uno`,
      `${SITE_URL}/blog/nota-uno`,
    ]);
    expect(entries[5]?.lastModified).toEqual(
      new Date("2026-12-15T10:00:00.000Z")
    );
    expect(entries[6]?.lastModified).toEqual(
      new Date("2026-12-18T12:00:00.000Z")
    );
  });

  it("sitemap.ts degrada limpiamente a rutas estáticas si Supabase no está disponible, responde error o lanza excepción", async () => {
    const expectedStatic = getStaticSitemapEntries();

    // Caso 1: credenciales placeholder / ausentes en CI
    createPublicSupabaseClientMock.mockReturnValueOnce(null);
    expect(await sitemap()).toEqual(expectedStatic);

    // Caso 2: error devuelto por Supabase
    createPublicSupabaseClientMock.mockReturnValueOnce({
      from: () => ({
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: null,
              error: { message: "connection refused" },
            }),
          }),
        }),
      }),
    });
    expect(await sitemap()).toEqual(expectedStatic);

    // Caso 3: excepción de red inesperada
    createPublicSupabaseClientMock.mockImplementationOnce(() => {
      throw new Error("DNS failure");
    });
    expect(await sitemap()).toEqual(expectedStatic);
  });
});

describe("Feed RSS (/blog/rss.xml): escape XML, formato RFC-2822 y resiliencia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("escapa entidades XML 1.0, elimina caracteres de control y formatea fechas RFC-2822", () => {
    expect(escapeXml("A & B <tag attr=\"1\" single='2'>\u0000\u0007")).toBe(
      "A &amp; B &lt;tag attr=&quot;1&quot; single=&apos;2&apos;&gt;"
    );
    expect(formatRssDate("2026-12-10T15:00:00.000Z")).toBe(
      "Thu, 10 Dec 2026 15:00:00 GMT"
    );
    expect(formatRssDate("fecha-invalida")).toBeNull();

    const xml = buildBlogRssXml(
      [
        {
          title: SAMPLE_BLOG_POST.title,
          slug: SAMPLE_BLOG_POST.slug,
          summary: SAMPLE_BLOG_POST.summary,
          created_at: SAMPLE_BLOG_POST.created_at,
          updated_at: SAMPLE_BLOG_POST.updated_at,
        },
      ],
      new Date("2026-12-20T00:00:00.000Z")
    );

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
    expect(xml).toContain(
      `<atom:link href="${RSS_FEED_URL}" rel="self" type="application/rss+xml" />`
    );
    expect(xml).toContain(
      "<title>Arquitectura &lt;script&gt;alert(1)&lt;/script&gt; &amp; Sistemas</title>"
    );
    expect(xml).toContain(
      `<link>${SITE_URL}/blog/arquitectura-y-sistemas</link>`
    );
    expect(xml).toContain("<pubDate>Thu, 10 Dec 2026 15:00:00 GMT</pubDate>");
    expect(xml).toContain(
      "<description>Resumen técnico con caracteres &lt;especiales&gt; &amp; comillas &quot;dobles&quot;.</description>"
    );
  });

  it("GET /blog/rss.xml devuelve RSS válido con cabeceras de caché y degrada limpio sin Supabase", async () => {
    const limitMock = vi.fn().mockResolvedValue({
      data: [
        {
          title: "Primera Nota",
          slug: "primera-nota",
          summary: "Síntesis & resumen",
          created_at: "2026-12-18T12:00:00.000Z",
          updated_at: "2026-12-18T12:00:00.000Z",
        },
      ],
      error: null,
    });
    const secondOrderMock = vi.fn(() => ({ limit: limitMock }));
    const firstOrderMock = vi.fn(() => ({ order: secondOrderMock }));
    const secondEqMock = vi.fn(() => ({ order: firstOrderMock }));
    const firstEqMock = vi.fn(() => ({ eq: secondEqMock }));
    const selectMock = vi.fn(() => ({ eq: firstEqMock }));
    const fromMock = vi.fn(() => ({ select: selectMock }));
    createPublicSupabaseClientMock.mockReturnValueOnce({ from: fromMock });

    const okResponse = await getBlogRss();
    expect(okResponse.status).toBe(200);
    expect(okResponse.headers.get("Content-Type")).toBe(
      "application/rss+xml; charset=utf-8"
    );
    expect(okResponse.headers.get("Cache-Control")).toContain("s-maxage=3600");
    const okBody = await okResponse.text();
    expect(okBody).toContain("<title>Primera Nota</title>");
    expect(okBody).toContain("Síntesis &amp; resumen");

    // Fallback en CI / sin Supabase
    createPublicSupabaseClientMock.mockReturnValueOnce(null);
    const fallbackResponse = await getBlogRss();
    expect(fallbackResponse.status).toBe(200);
    expect(fallbackResponse.headers.get("Content-Type")).toBe(
      "application/rss+xml; charset=utf-8"
    );
    expect(fallbackResponse.headers.get("Cache-Control")).toContain(
      "s-maxage=300"
    );
    const fallbackBody = await fallbackResponse.text();
    expect(fallbackBody).toContain("<channel>");
    expect(fallbackBody).not.toContain("<item>");
  });
});

describe("createPublicSupabaseClient (detección de placeholders y credenciales inválidas)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("retorna null si faltan variables o son placeholders de CI, y crea cliente si son válidas", async () => {
    const actualPublic = await vi.importActual<
      typeof import("@/lib/supabase/public")
    >("@/lib/supabase/public");

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(actualPublic.createPublicSupabaseClient()).toBeNull();

    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_URL",
      "https://ci-placeholder.supabase.co"
    );
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "ci-placeholder-anon-key");
    expect(actualPublic.createPublicSupabaseClient()).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "ftp://invalido.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "real-anon-key");
    expect(actualPublic.createPublicSupabaseClient()).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://mi-proyecto.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key-de-prueba");
    const client = actualPublic.createPublicSupabaseClient();
    expect(client).not.toBeNull();
  });
});

describe("Favicons oficiales, integridad binaria y manifest.ts", () => {
  it("declara metadatos completos de íconos con cache-busting y sin duplicado en src/app/favicon.ico", () => {
    expect(existsSync(path.join(process.cwd(), "src/app/favicon.ico"))).toBe(
      false
    );

    expect(SITE_ICONS.shortcut).toEqual([
      { url: `/favicon.ico?${ICON_CACHE_VERSION}`, type: "image/x-icon" },
    ]);
    expect(SITE_ICONS.icon.map((item) => item.sizes)).toEqual([
      "any",
      "16x16",
      "32x32",
      "48x48",
      "any",
    ]);
    expect(SITE_ICONS.icon.at(-1)).toEqual({
      url: `/icon.svg?${ICON_CACHE_VERSION}`,
      sizes: "any",
      type: "image/svg+xml",
    });
    expect(SITE_ICONS.apple).toEqual([
      {
        url: `/apple-icon.png?${ICON_CACHE_VERSION}`,
        sizes: "180x180",
        type: "image/png",
      },
    ]);
  });

  it("manifest.ts devuelve metadatos de marca e íconos 192, 512 y SVG con display browser", () => {
    const result = manifest();

    expect(result.start_url).toBe("/");
    expect(result.display).toBe("browser");
    expect(result.background_color).toBe("#fbfbf9");
    expect(result.theme_color).toBe("#0e0e0e");
    expect(result.icons).toEqual([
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
    ]);
  });

  it("verifica la integridad binaria de favicon.ico (16/32/48 BMP planes=1), PNGs y SVG en public/", () => {
    const publicDir = path.join(process.cwd(), "public");

    // Multi-res ICO con 3 entradas BMP 32-bit (planes=1)
    const icoBuf = readFileSync(path.join(publicDir, "favicon.ico"));
    expect(icoBuf.readUInt16LE(0)).toBe(0);
    expect(icoBuf.readUInt16LE(2)).toBe(1);
    const entryCount = icoBuf.readUInt16LE(4);
    expect(entryCount).toBe(3);

    const icoSizes: number[] = [];
    for (let i = 0; i < entryCount; i++) {
      const offset = 6 + i * 16;
      const width = icoBuf.readUInt8(offset);
      const height = icoBuf.readUInt8(offset + 1);
      const planes = icoBuf.readUInt16LE(offset + 4);
      const bpp = icoBuf.readUInt16LE(offset + 6);
      const imageOffset = icoBuf.readUInt32LE(offset + 12);

      expect(width).toBe(height);
      expect(planes).toBe(1);
      expect(bpp).toBe(32);
      // BITMAPINFOHEADER estándar de 40 bytes (BMP 32-bit, no PNG embebido)
      expect(icoBuf.readUInt32LE(imageOffset)).toBe(40);
      icoSizes.push(width);
    }
    expect(icoSizes).toEqual([16, 32, 48]);

    // PNGs exactos leídos desde la cabecera IHDR
    const expectedPngs: ReadonlyArray<readonly [string, number]> = [
      ["favicon-16x16.png", 16],
      ["favicon-32x32.png", 32],
      ["favicon-48x48.png", 48],
      ["apple-icon.png", 180],
      ["icon-192.png", 192],
      ["icon-512.png", 512],
    ];

    for (const [filename, expectedSize] of expectedPngs) {
      const pngBuf = readFileSync(path.join(publicDir, filename));
      expect(pngBuf.subarray(0, 8)).toEqual(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      );
      expect(pngBuf.readUInt32BE(16)).toBe(expectedSize);
      expect(pngBuf.readUInt32BE(20)).toBe(expectedSize);
    }

    const svgText = readFileSync(path.join(publicDir, "icon.svg"), "utf-8");
    expect(svgText).toContain('viewBox="0 0 64 64"');
    expect(svgText).toContain("#fbfbf9");
    expect(svgText).toContain("#0e0e0e");

    // Tarjeta Open Graph oficial 1200x630 PNG válida
    const ogBuf = readFileSync(path.join(publicDir, "og-image.png"));
    expect(ogBuf.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    expect(ogBuf.readUInt32BE(16)).toBe(1200);
    expect(ogBuf.readUInt32BE(20)).toBe(630);
  });
});
