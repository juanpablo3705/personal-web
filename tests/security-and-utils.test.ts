import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeRoutePathname } from "@/components/layout/PublicShell";
import { findPostAndNeighbors } from "@/components/ui/post-neighbors";
import {
  getPublishedCatalogForSlug,
  getPublishedPostsPaginated,
  parsePageParam,
} from "@/components/ui/post-queries";
import { getCvPublicUrl } from "@/lib/cv";
import {
  getImageExtension,
  hasPdfMagicBytes,
  hasValidImageMagicBytes,
  isSafeHttpsUrl,
} from "@/lib/media-validation";
import { sanitizePostHtml } from "@/lib/sanitize-html";
import type { Post } from "@/lib/types/database";
import { formatBlogDate } from "@/lib/utils";

function makePost(overrides: Partial<Post> & { id: string; slug: string; title: string }): Post {
  return {
    type: "blog",
    status: "published",
    summary: null,
    thumbnail_url: null,
    content: null,
    created_at: "2026-11-03T12:00:00.000Z",
    updated_at: "2026-11-03T12:00:00.000Z",
    ...overrides,
  };
}

describe("sanitizePostHtml", () => {
  it("preserva HTML editorial permitido, fuerza rel seguro en enlaces externos e inyecta lazy/async en imágenes", () => {
    const html =
      '<h2>Subtítulo</h2><p>Texto <strong>fuerte</strong> y <em>cursiva</em> con <a href="https://jpjp.cl" target="_blank">enlace</a>.</p><img src="https://example.com/foto.webp" alt="Foto" width="1200" height="800"><img src="https://example.com/otra.png" width="100%" height="auto">';
    const cleaned = sanitizePostHtml(html);

    expect(cleaned).toContain("<h2>Subtítulo</h2>");
    expect(cleaned).toContain("<strong>fuerte</strong>");
    expect(cleaned).toContain("<em>cursiva</em>");
    expect(cleaned).toContain('rel="noopener noreferrer"');
    expect(cleaned).toContain(
      '<img src="https://example.com/foto.webp" alt="Foto" width="1200" height="800" loading="lazy" decoding="async" />'
    );
    expect(cleaned).toContain(
      '<img src="https://example.com/otra.png" alt="" loading="lazy" decoding="async" />'
    );
  });

  it("descarta scripts, iframes, eventos inline y esquemas peligrosos", () => {
    const dirty =
      '<p onclick="alert(1)">Hola</p><script>alert("xss")</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)">malo</a><a href="//evil.test/x">relativo</a><img src="data:image/svg+xml,<svg/>" onerror="alert(1)" />';
    const cleaned = sanitizePostHtml(dirty);

    expect(cleaned).not.toContain("<script");
    expect(cleaned).not.toContain("<iframe");
    expect(cleaned).not.toContain("onclick");
    expect(cleaned).not.toContain("onerror");
    expect(cleaned).not.toContain("javascript:");
    expect(cleaned).not.toContain("//evil.test");
    expect(cleaned).not.toContain("data:image/svg+xml");
    expect(cleaned).toContain("<p>Hola</p>");
  });

  it("devuelve cadena vacía ante valores nulos o vacíos", () => {
    expect(sanitizePostHtml(null)).toBe("");
    expect(sanitizePostHtml(undefined)).toBe("");
    expect(sanitizePostHtml("")).toBe("");
  });
});

describe("media-validation", () => {
  it("valida magic bytes de PDF", () => {
    const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const spoofed = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect(hasPdfMagicBytes(validPdf)).toBe(true);
    expect(hasPdfMagicBytes(spoofed)).toBe(false);
    expect(hasPdfMagicBytes(new Uint8Array([0x25, 0x50]))).toBe(false);
  });

  it("valida magic bytes de imágenes permitidas y rechaza formatos falsificados", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const gif = new TextEncoder().encode("GIF89a000000");
    const webp = new TextEncoder().encode("RIFF0000WEBP");
    const avif = new TextEncoder().encode("0000ftypavif0000");
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");

    expect(hasValidImageMagicBytes(jpeg, "image/jpeg")).toBe(true);
    expect(hasValidImageMagicBytes(png, "image/png")).toBe(true);
    expect(hasValidImageMagicBytes(gif, "image/gif")).toBe(true);
    expect(hasValidImageMagicBytes(webp, "image/webp")).toBe(true);
    expect(hasValidImageMagicBytes(avif, "image/avif")).toBe(true);

    expect(hasValidImageMagicBytes(png, "image/jpeg")).toBe(false);
    expect(hasValidImageMagicBytes(svg, "image/png")).toBe(false);
    expect(hasValidImageMagicBytes(svg, "image/svg+xml")).toBe(false);
    expect(hasValidImageMagicBytes(new Uint8Array([0xff, 0xd8]), "image/jpeg")).toBe(false);
  });

  it("valida URLs HTTPS seguras y extensiones de imagen permitidas", () => {
    expect(isSafeHttpsUrl("")).toBe(true);
    expect(isSafeHttpsUrl("https://jpjp.cl/foto.webp")).toBe(true);
    expect(isSafeHttpsUrl("http://jpjp.cl/foto.webp")).toBe(false);
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsUrl("no-es-url")).toBe(false);

    expect(getImageExtension("portada.WEBP")).toBe("webp");
    expect(getImageExtension("foto.jpeg")).toBe("jpeg");
    expect(getImageExtension("vector.svg")).toBe("");
    expect(getImageExtension("archivo.html")).toBe("");
  });
});

describe("formatBlogDate", () => {
  it("formatea fechas ISO en DD/MM/YYYY usando zona fija America/Santiago", () => {
    // 2026-11-03T01:30:00Z corresponde al 02/11/2026 en America/Santiago (UTC-3)
    expect(formatBlogDate("2026-11-03T01:30:00.000Z")).toBe("02/11/2026");
    expect(formatBlogDate("2026-11-03T15:00:00.000Z")).toBe("03/11/2026");
  });

  it("retorna cadena vacía ante fechas vacías o inválidas", () => {
    expect(formatBlogDate("")).toBe("");
    expect(formatBlogDate("fecha-invalida")).toBe("");
  });
});

describe("getCvPublicUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("construye la URL pública normalizando barras finales", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co///");
    expect(getCvPublicUrl()).toBe(
      "https://demo.supabase.co/storage/v1/object/public/documents/cv_actual.pdf?download=CV_JuanPabloOyanedel.pdf"
    );
  });

  it("usa ruta relativa de respaldo cuando falta NEXT_PUBLIC_SUPABASE_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(getCvPublicUrl()).toBe(
      "/storage/v1/object/public/documents/cv_actual.pdf?download=CV_JuanPabloOyanedel.pdf"
    );
  });
});

describe("findPostAndNeighbors y parsePageParam", () => {
  it("resuelve correctamente entrada actual, anterior (más antigua) y siguiente (más reciente)", () => {
    const posts: Post[] = [
      makePost({ id: "1", slug: "post-3", title: "Más reciente" }),
      makePost({ id: "2", slug: "post-2", title: "Intermedio" }),
      makePost({ id: "3", slug: "post-1", title: "Más antiguo" }),
    ];

    const mid = findPostAndNeighbors(posts, "post-2");
    expect(mid.post?.slug).toBe("post-2");
    expect(mid.nextPost).toEqual({ slug: "post-3", title: "Más reciente" });
    expect(mid.prevPost).toEqual({ slug: "post-1", title: "Más antiguo" });

    const newest = findPostAndNeighbors(posts, "post-3");
    expect(newest.nextPost).toBeNull();
    expect(newest.prevPost?.slug).toBe("post-2");

    const missing = findPostAndNeighbors(posts, "inexistente");
    expect(missing).toEqual({ post: null, prevPost: null, nextPost: null });
  });

  it("acota el parámetro de página entre 1 y 1000", () => {
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("0")).toBe(1);
    expect(parsePageParam("-5")).toBe(1);
    expect(parsePageParam("abc")).toBe(1);
    expect(parsePageParam("3")).toBe(3);
    expect(parsePageParam(["4", "9"])).toBe(4);
    expect(parsePageParam("99999")).toBe(1000);
  });
});

describe("normalizeRoutePathname", () => {
  it("normaliza artefactos SSR/ISR de la ruta raíz y prefijos de route groups", () => {
    expect(normalizeRoutePathname(null)).toBe("/");
    expect(normalizeRoutePathname(undefined)).toBe("/");
    expect(normalizeRoutePathname("")).toBe("/");
    expect(normalizeRoutePathname("/")).toBe("/");
    expect(normalizeRoutePathname("/index")).toBe("/");
    expect(normalizeRoutePathname("/index/")).toBe("/");
    expect(normalizeRoutePathname("/index.html")).toBe("/");
    expect(normalizeRoutePathname("/(public)")).toBe("/");
    expect(normalizeRoutePathname("/(public)/")).toBe("/");
    expect(normalizeRoutePathname("/(public)/contacto")).toBe("/contacto");
    expect(normalizeRoutePathname("/(admin)/login")).toBe("/login");
    expect(normalizeRoutePathname("/proyectos/mi-app")).toBe("/proyectos/mi-app");
  });
});

describe("post-queries con cliente público sin cookies (resiliencia CI)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("degrada inmediatamente sin llamadas de red cuando Supabase usa placeholders o está vacío", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_URL",
      "https://ci-placeholder.supabase.co"
    );
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "ci-placeholder-anon-key");

    const paginated = await getPublishedPostsPaginated("blog", 1);
    expect(paginated).toEqual({
      posts: [],
      totalCount: 0,
      currentPage: 1,
      totalPages: 1,
      hasPrevPage: false,
      hasNextPage: false,
    });

    const slugLookup = await getPublishedCatalogForSlug(
      "project",
      "cualquier-slug"
    );
    expect(slugLookup).toBeNull();

    // Slug con codificación URI malformada devuelve null sin lanzar excepción
    expect(await getPublishedCatalogForSlug("blog", "%E0%A4%A")).toBeNull();
  });
});
