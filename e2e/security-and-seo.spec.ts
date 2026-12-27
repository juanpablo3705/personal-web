import { expect, test } from "@playwright/test";

test.describe("Seguridad HTTP, rutas límite, SEO y consola limpia", () => {
  test("Cabeceras HTTP de seguridad en / y no-store + noindex en /login y /dashboard", async ({
    request,
  }) => {
    const homeRes = await request.get("/");
    expect(homeRes.status()).toBe(200);

    const homeHeaders = homeRes.headers();
    expect(homeHeaders["content-security-policy"]).toContain(
      "default-src 'self'"
    );
    expect(homeHeaders["content-security-policy"]).toContain(
      "script-src 'self' 'unsafe-inline'"
    );
    expect(homeHeaders["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    );
    expect(homeHeaders["content-security-policy"]).toContain(
      "object-src 'none'"
    );
    expect(homeHeaders["strict-transport-security"]).toContain(
      "max-age=31536000"
    );
    expect(homeHeaders["strict-transport-security"]).toContain(
      "includeSubDomains"
    );
    expect(homeHeaders["x-frame-options"]).toBe("DENY");
    expect(homeHeaders["x-content-type-options"]).toBe("nosniff");
    expect(homeHeaders["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin"
    );
    expect(homeHeaders["cross-origin-resource-policy"]).toBe("same-origin");
    expect(homeHeaders["x-powered-by"]).toBeUndefined();

    const loginRes = await request.get("/login");
    expect(loginRes.status()).toBe(200);
    expect(loginRes.headers()["cache-control"]).toContain("private");
    expect(loginRes.headers()["cache-control"]).toContain("no-store");
    expect(loginRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    // /dashboard sin sesión redirige a /login y preserva cabeceras private/no-store + noindex
    const dashboardRedirectRes = await request.get("/dashboard", {
      maxRedirects: 0,
    });
    expect([302, 303, 307, 308]).toContain(dashboardRedirectRes.status());
    expect(dashboardRedirectRes.headers()["location"]).toMatch(/\/login$/);
    expect(dashboardRedirectRes.headers()["cache-control"]).toContain(
      "private"
    );
    expect(dashboardRedirectRes.headers()["cache-control"]).toContain(
      "no-store"
    );
    expect(dashboardRedirectRes.headers()["x-robots-tag"]).toBe(
      "noindex, nofollow"
    );
  });

  test("Rutas límite: paginación extrema no produce 500 y slugs inexistentes responden 404", async ({
    request,
  }) => {
    const edgeQueries = ["?page=0", "?page=-5", "?page=abc", "?page=9999"];
    const edgeUrls = ["/proyectos", "/blog"].flatMap((baseRoute) =>
      edgeQueries.map((query) => `${baseRoute}${query}`)
    );

    const edgeResponses = await Promise.all(
      edgeUrls.map(async (url) => ({ url, res: await request.get(url) }))
    );

    for (const { url, res } of edgeResponses) {
      expect(res.status(), `${url} no debe producir error 500`).toBe(200);
    }

    const [missingBlogRes, missingProjectRes] = await Promise.all([
      request.get(`/blog/${encodeURIComponent("slug-que-no-existe-jamás")}`),
      request.get(
        `/proyectos/${encodeURIComponent("slug-que-no-existe-jamás")}`
      ),
    ]);

    expect(missingBlogRes.status()).toBe(404);
    expect(missingProjectRes.status()).toBe(404);

    const missingProjectHtml = await missingProjectRes.text();
    expect(missingProjectHtml).toContain("Error 404");
    expect(missingProjectHtml).toContain(
      "La página o publicación solicitada no existe o ya no está disponible."
    );
    expect(missingProjectHtml).not.toContain("This page could not be found");

    // Si el entorno cuenta con publicaciones reales en el sitemap, verificar que la ruta directa
    // entregue el título y el diálogo del artículo desde el primer byte de HTML SSR (sin JS).
    const sitemapXml = await (await request.get("/sitemap.xml")).text();
    const firstPostUrlMatch = sitemapXml.match(
      /<loc>https:\/\/jpjp\.cl(\/(?:blog|proyectos)\/[^<]+)<\/loc>/
    );
    if (firstPostUrlMatch?.[1]) {
      const ssrPostRes = await request.get(firstPostUrlMatch[1]);
      expect(ssrPostRes.status()).toBe(200);
      const ssrPostHtml = await ssrPostRes.text();
      expect(ssrPostHtml).toContain('id="modal-post-title"');
      expect(ssrPostHtml).toContain('role="dialog"');
    }
  });

  test("SEO y RSS: /robots.txt, /sitemap.xml y /blog/rss.xml responden 200 con estructura válida", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    expect(robotsRes.headers()["content-type"]).toContain("text/plain");
    const robotsBody = await robotsRes.text();
    expect(robotsBody).toMatch(/user-agent:\s*\*/i);
    expect(robotsBody).toContain("Allow: /");
    expect(robotsBody).toContain("Disallow: /login");
    expect(robotsBody).toContain("Disallow: /dashboard");
    expect(robotsBody).toContain("Sitemap: https://jpjp.cl/sitemap.xml");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    expect(sitemapRes.headers()["content-type"]).toContain("xml");
    const sitemapBody = await sitemapRes.text();
    expect(sitemapBody).toContain("<urlset");
    expect(sitemapBody).toContain("<loc>https://jpjp.cl</loc>");
    expect(sitemapBody).toContain("<loc>https://jpjp.cl/proyectos</loc>");
    expect(sitemapBody).toContain("<loc>https://jpjp.cl/blog</loc>");
    expect(sitemapBody).toContain("<loc>https://jpjp.cl/ideas</loc>");
    expect(sitemapBody).toContain("<loc>https://jpjp.cl/contacto</loc>");
    expect(sitemapBody).not.toContain("/login");
    expect(sitemapBody).not.toContain("/dashboard");

    const rssRes = await request.get("/blog/rss.xml");
    expect(rssRes.status()).toBe(200);
    expect(rssRes.headers()["content-type"]).toContain("application/rss+xml");
    expect(rssRes.headers()["cache-control"]).toContain("public");
    expect(rssRes.headers()["cache-control"]).toContain("s-maxage=");
    const rssBody = await rssRes.text();
    expect(rssBody).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    expect(rssBody).toContain('<rss version="2.0"');
    expect(rssBody).toContain("<channel>");
    expect(rssBody).toContain("<link>https://jpjp.cl/blog</link>");
    expect(rssBody).toContain(
      'href="https://jpjp.cl/blog/rss.xml" rel="self" type="application/rss+xml"'
    );
  });

  test("Favicons y Web App Manifest: HTTP 200, CORP cross-origin y etiquetas <link> sin duplicados", async ({
    request,
    page,
  }) => {
    const iconAssets: ReadonlyArray<{
      path: string;
      contentTypePattern: RegExp;
    }> = [
      { path: "/favicon.ico", contentTypePattern: /image\/(x-icon|vnd\.microsoft\.icon)/i },
      { path: "/favicon-16x16.png", contentTypePattern: /image\/png/i },
      { path: "/favicon-32x32.png", contentTypePattern: /image\/png/i },
      { path: "/favicon-48x48.png", contentTypePattern: /image\/png/i },
      { path: "/apple-icon.png", contentTypePattern: /image\/png/i },
      { path: "/icon-192.png", contentTypePattern: /image\/png/i },
      { path: "/icon-512.png", contentTypePattern: /image\/png/i },
      { path: "/icon.svg", contentTypePattern: /image\/svg\+xml/i },
      { path: "/og-image.png", contentTypePattern: /image\/png/i },
      {
        path: "/manifest.webmanifest",
        contentTypePattern: /application\/(manifest\+)?json/i,
      },
    ];

    const assetResponses = await Promise.all(
      iconAssets.map(async (asset) => ({
        ...asset,
        res: await request.get(asset.path),
      }))
    );

    for (const { path: assetPath, contentTypePattern, res } of assetResponses) {
      expect(res.status(), `HTTP 200 en ${assetPath}`).toBe(200);
      expect(res.headers()["content-type"], `Content-Type en ${assetPath}`).toMatch(
        contentTypePattern
      );
      expect(
        res.headers()["cross-origin-resource-policy"],
        `CORP cross-origin en ${assetPath}`
      ).toBe("cross-origin");
    }

    const manifestRes = assetResponses.find(
      (item) => item.path === "/manifest.webmanifest"
    )?.res;
    const manifestJson = (await manifestRes?.json()) as {
      start_url?: string;
      display?: string;
      background_color?: string;
      theme_color?: string;
      icons?: Array<{ src: string; sizes: string }>;
    };
    expect(manifestJson.start_url).toBe("/");
    expect(manifestJson.display).toBe("browser");
    expect(manifestJson.background_color).toBe("#fbfbf9");
    expect(manifestJson.theme_color).toBe("#0e0e0e");
    expect(manifestJson.icons?.map((i) => i.sizes)).toEqual([
      "192x192",
      "512x512",
      "any",
    ]);

    // Verificar etiquetas <link>, tarjeta Open Graph y 404 editorial interactiva sin <title> duplicado
    for (const route of [
      "/",
      "/contacto",
      "/ruta-inexistente-favicon-check",
      "/proyectos/slug-que-no-existe-jamas",
    ]) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      if (
        route === "/ruta-inexistente-favicon-check" ||
        route === "/proyectos/slug-que-no-existe-jamas"
      ) {
        expect(response?.status()).toBe(404);
        await page.waitForSelector("html.fonts-ready", { timeout: 10_000 });
        await expect(
          page.getByRole("heading", {
            name: /La página o publicación solicitada no existe/i,
          })
        ).toBeVisible();
        await expect(page.locator(".public-scope")).not.toHaveAttribute("inert");
        expect(await page.locator("head title").count()).toBe(1);
      } else {
        expect(response?.status()).toBe(200);
        await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
          "content",
          "https://jpjp.cl/og-image.png?v=jpjp"
        );
        await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
          "content",
          "https://jpjp.cl/og-image.png?v=jpjp"
        );
      }

      const iconLinks = await page.evaluate(() => {
        const readLinks = (selector: string) =>
          Array.from(document.querySelectorAll<HTMLLinkElement>(selector)).map(
            (el) => ({
              rel: el.getAttribute("rel"),
              href: el.getAttribute("href"),
              sizes: el.getAttribute("sizes"),
              type: el.getAttribute("type"),
            })
          );

        return {
          shortcut: readLinks('link[rel="shortcut icon"]'),
          icons: readLinks('link[rel="icon"]'),
          apple: readLinks('link[rel="apple-touch-icon"]'),
          manifest: readLinks('link[rel="manifest"]'),
        };
      });

      expect(iconLinks.shortcut, `shortcut icon en ${route}`).toEqual([
        {
          rel: "shortcut icon",
          href: "/favicon.ico?v=jpjp",
          sizes: null,
          type: "image/x-icon",
        },
      ]);
      expect(iconLinks.icons, `icon links sin duplicados en ${route}`).toEqual([
        {
          rel: "icon",
          href: "/favicon.ico?v=jpjp",
          sizes: "any",
          type: "image/x-icon",
        },
        {
          rel: "icon",
          href: "/favicon-16x16.png?v=jpjp",
          sizes: "16x16",
          type: "image/png",
        },
        {
          rel: "icon",
          href: "/favicon-32x32.png?v=jpjp",
          sizes: "32x32",
          type: "image/png",
        },
        {
          rel: "icon",
          href: "/favicon-48x48.png?v=jpjp",
          sizes: "48x48",
          type: "image/png",
        },
        {
          rel: "icon",
          href: "/icon.svg?v=jpjp",
          sizes: "any",
          type: "image/svg+xml",
        },
      ]);
      expect(iconLinks.apple, `apple-touch-icon en ${route}`).toEqual([
        {
          rel: "apple-touch-icon",
          href: "/apple-icon.png?v=jpjp",
          sizes: "180x180",
          type: "image/png",
        },
      ]);
      expect(iconLinks.manifest, `manifest único en ${route}`).toEqual([
        {
          rel: "manifest",
          href: "/manifest.webmanifest",
          sizes: null,
          type: null,
        },
      ]);
    }
  });

  test("Consola limpia y 0 violaciones de CSP en todas las rutas clave", async ({
    page,
    baseURL,
  }) => {
    const expectedOrigin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
    const consoleErrors: string[] = [];
    const preloadWarnings: string[] = [];
    const pageErrors: string[] = [];
    const cspViolations: string[] = [];

    await page.addInitScript(() => {
      const win = window as Window & { __cspViolations?: string[] };
      win.__cspViolations = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        win.__cspViolations?.push(
          `${event.effectiveDirective}: ${event.blockedURI || "inline"}`
        );
      });
    });

    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    page.on("console", (msg) => {
      if (
        msg.type() === "warning" &&
        /preloaded using link preload but not used/i.test(msg.text())
      ) {
        preloadWarnings.push(msg.text());
        return;
      }
      if (msg.type() !== "error") return;
      const locUrl = msg.location().url;
      const isThirdPartyEmbed =
        Boolean(locUrl) &&
        !locUrl.startsWith(expectedOrigin) &&
        !locUrl.startsWith("about:");
      if (/content security policy/i.test(msg.text())) {
        cspViolations.push(msg.text());
        return;
      }
      if (!isThirdPartyEmbed) {
        consoleErrors.push(`[${locUrl || "inline"}] ${msg.text()}`);
      }
    });

    const routes = [
      "/",
      "/proyectos",
      "/blog",
      "/ideas",
      "/contacto",
      "/login",
    ] as const;

    for (const route of routes) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `Estado HTTP en ${route}`).toBe(200);
      await page.waitForSelector("html.fonts-ready", { timeout: 10_000 });
      await expect(page).toHaveTitle(
        "Juan Pablo Oyanedel / Proyectos, Blog, Ideas y Contacto"
      );

      const routeCsp = await page.evaluate(
        () =>
          (window as Window & { __cspViolations?: string[] })
            .__cspViolations ?? []
      );
      for (const violation of routeCsp) {
        cspViolations.push(`${route} -> ${violation}`);
      }
    }

    expect(cspViolations, "Violaciones de CSP detectadas").toEqual([]);
    expect(preloadWarnings, "Advertencias de preload no utilizado").toEqual([]);
    expect(pageErrors, "Errores no controlados de página").toEqual([]);
    expect(consoleErrors, "Errores de consola en rutas propias").toEqual([]);
  });
});
