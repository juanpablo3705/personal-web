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
