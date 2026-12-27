import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function waitForPageReady(page: Page) {
  await page.waitForSelector("html.fonts-ready", { timeout: 10_000 });
  // Esperar a que terminen los fundidos iniciales (body 250ms y main.fade-500 500ms)
  // antes de medir contraste con Axe para evitar falsos positivos en runners lentos de CI.
  await expect(page.locator("body")).toHaveCSS("opacity", "1", {
    timeout: 5_000,
  });
  const mainFade = page.locator("main.fade-500");
  if ((await mainFade.count()) > 0) {
    await expect(mainFade).toHaveCSS("opacity", "1", { timeout: 5_000 });
  }
}

async function assertNoSeriousA11yViolations(
  page: Page,
  routeLabel: string,
  options?: { excludeSelectors?: readonly string[] }
) {
  let builder = new AxeBuilder({ page }).withTags([
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
  ]);
  for (const selector of options?.excludeSelectors ?? []) {
    builder = builder.exclude(selector);
  }
  const results = await builder.analyze();

  const blocking = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious"
  );

  expect(
    blocking,
    `Violaciones críticas/serias de accesibilidad en ${routeLabel}:\n${blocking
      .map(
        (v) =>
          `- [${v.impact}] ${v.id}: ${v.help} (${v.nodes
            .map((n) => n.target.join(" "))
            .join(", ")})`
      )
      .join("\n")}`
  ).toEqual([]);
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return (
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
    );
  });
  expect(overflow).toBeLessThanOrEqual(1);
}

test.describe("Flujos críticos y accesibilidad (WCAG 2.0/2.1 A/AA)", () => {
  test("Perfil (/): hero oscuro inicial sin menú, transición a claro, CV y 0 violaciones Axe", async ({
    page,
  }) => {
    const cspViolations: string[] = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        /content security policy/i.test(msg.text())
      ) {
        cspViolations.push(msg.text());
      }
    });

    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);

    // Cabeceras de seguridad básicas
    const headers = response?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-powered-by"]).toBeUndefined();

    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    await expect(page).toHaveTitle(
      "Juan Pablo Oyanedel / Proyectos, Blog, Ideas y Contacto"
    );

    // JSON-LD Person presente, parseable y sin violaciones de CSP
    const ldJsonText = await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(ldJsonText).toBeTruthy();
    const parsedLd = JSON.parse(ldJsonText ?? "{}") as { "@type"?: string };
    expect(parsedLd["@type"]).toBe("Person");
    await expect(
      page.locator('link[rel="alternate"][type="application/rss+xml"]')
    ).toHaveAttribute("href", "https://jpjp.cl/blog/rss.xml");
    expect(cspViolations).toEqual([]);

    const shell = page.locator(".public-scope");
    const navbar = page.locator('header[data-site-navbar="true"]');

    await expect(shell).toHaveClass(/theme-inverted/);
    await expect(navbar).toHaveAttribute("aria-hidden", "true");
    await expect(navbar).toHaveAttribute("inert", "");
    await expect(
      page.getByRole("heading", { name: "Juan Pablo Oyanedel" })
    ).toBeVisible();

    await assertNoSeriousA11yViolations(page, "/ (Hero 1 oscuro)");

    // Transición al Momento 2 (Hero 2 blanco + aparición del menú superior)
    await page.keyboard.press("ArrowDown");

    await expect(shell).toHaveClass(/theme-normal/);
    await expect(shell).toHaveCSS("background-color", "rgb(251, 251, 249)", {
      timeout: 5_000,
    });
    await expect(navbar).toHaveClass(/opacity-100/);
    await expect(navbar).toHaveCSS("opacity", "1", { timeout: 5_000 });
    await expect(
      navbar.locator('a[href="/"]')
    ).toHaveAttribute("data-active-highlight", "true");

    await assertNoSeriousA11yViolations(page, "/ (Hero 2 claro)");

    // Bloque CV y descarga de PDF presentes
    await expect(page.locator('[data-home-cv="true"]')).toBeAttached();
    await expect(
      page.getByRole("link", { name: "Descargar CV en PDF >" })
    ).toHaveAttribute("href", /cv_actual\.pdf/);
  });

  test("Proyectos (/proyectos): catálogo, modal interactivo (si hay entradas) y Axe", async ({
    page,
  }) => {
    const response = await page.goto("/proyectos", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    const navbar = page.locator('header[data-site-navbar="true"]');
    await expect(navbar.locator('a[href="/proyectos"]')).toHaveAttribute(
      "data-active-highlight",
      "true"
    );

    await assertNoSeriousA11yViolations(page, "/proyectos");

    // Si el entorno tiene entradas publicadas, verificar apertura/cierre de modal
    const firstProjectButton = page
      .locator("article h2 button.hyper-link")
      .first();
    if ((await firstProjectButton.count()) > 0) {
      await firstProjectButton.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible({ timeout: 3000 });
      await expect(page).toHaveURL(/\/proyectos\/.+/);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden({ timeout: 3000 });
      await expect(page).toHaveURL(/\/proyectos$/);
    }
  });

  test("Blog (/blog): listado cronológico y Axe", async ({ page }) => {
    const response = await page.goto("/blog", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    const navbar = page.locator('header[data-site-navbar="true"]');
    await expect(navbar.locator('a[href="/blog"]')).toHaveAttribute(
      "data-active-highlight",
      "true"
    );

    await assertNoSeriousA11yViolations(page, "/blog");
  });

  test("Ideas (/ideas): embeds multimedia presentes y Axe", async ({ page }) => {
    const response = await page.goto("/ideas", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    const navbar = page.locator('header[data-site-navbar="true"]');
    await expect(navbar.locator('a[href="/ideas"]')).toHaveAttribute(
      "data-active-highlight",
      "true"
    );

    await expect(
      page.locator('iframe[src*="bandcamp.com/EmbeddedPlayer"]')
    ).toHaveCount(1);
    await expect(
      page.locator('iframe[src*="w.soundcloud.com/player"]')
    ).toHaveCount(2);
    await expect(
      page.locator('iframe[src*="instagram.com/perrosatrapados/embed"]')
    ).toHaveCount(1);

    const iframes = page.locator("iframe");
    const iframeCount = await iframes.count();
    expect(iframeCount).toBe(4);
    for (let i = 0; i < iframeCount; i++) {
      await expect(iframes.nth(i)).toHaveAttribute("title", /.+/);
    }

    // Excluimos el DOM interno de reproductores cross-origin de terceros (Bandcamp/SoundCloud/Instagram),
    // manteniendo el chequeo WCAG completo sobre todo el documento propio y sus títulos de iframe.
    await assertNoSeriousA11yViolations(page, "/ideas", {
      excludeSelectors: ["iframe"],
    });
  });

  test("Contacto (/contacto): campos sin recuadro de foco al seleccionar y Axe", async ({
    page,
  }) => {
    const response = await page.goto("/contacto", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    const nombreInput = page.getByLabel("Nombre");
    await nombreInput.scrollIntoViewIfNeeded();
    await nombreInput.click();

    const focusStyles = await nombreInput.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return {
        outlineColor: style.outlineColor,
        boxShadow: style.boxShadow,
      };
    });
    expect(focusStyles.outlineColor).toBe("rgba(0, 0, 0, 0)");
    expect(focusStyles.boxShadow).toBe("none");

    await assertNoSeriousA11yViolations(page, "/contacto");
  });

  test("Portal privado: /dashboard redirige a /login sin sesión, headers noindex/no-store y Axe", async ({
    page,
  }) => {
    const response = await page.goto("/dashboard", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/login$/);
    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    const headers = response?.headers() ?? {};
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(headers["cache-control"]).toContain("no-store");

    await expect(page.getByLabel("Correo electrónico")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar sesión >" })
    ).toBeVisible();

    await assertNoSeriousA11yViolations(page, "/login");
  });

  test("Página 404 editorial en español: sin desborde horizontal, interactiva y 0 violaciones Axe", async ({
    page,
  }) => {
    const response = await page.goto("/ruta-que-no-existe-404", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(404);
    await waitForPageReady(page);
    await assertNoHorizontalOverflow(page);

    await expect(
      page.getByRole("heading", {
        name: /La página o publicación solicitada no existe/i,
      })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Volver a Perfil >" })
    ).toBeVisible();

    await assertNoSeriousA11yViolations(page, "404 editorial");
  });

  test("SEO técnico: robots.txt, sitemap.xml y feed /blog/rss.xml válidos", async ({
    request,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /login");
    expect(robotsText).toContain("Disallow: /dashboard");
    expect(robotsText).toContain("Sitemap: https://jpjp.cl/sitemap.xml");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("<urlset");
    expect(sitemapXml).toContain("<loc>https://jpjp.cl</loc>");
    expect(sitemapXml).toContain("<loc>https://jpjp.cl/proyectos</loc>");
    expect(sitemapXml).toContain("<loc>https://jpjp.cl/blog</loc>");
    expect(sitemapXml).toContain("<loc>https://jpjp.cl/ideas</loc>");
    expect(sitemapXml).toContain("<loc>https://jpjp.cl/contacto</loc>");

    const rssRes = await request.get("/blog/rss.xml");
    expect(rssRes.status()).toBe(200);
    expect(rssRes.headers()["content-type"]).toContain("application/rss+xml");
    const rssXml = await rssRes.text();
    expect(rssXml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(rssXml).toContain("<rss version=\"2.0\"");
    expect(rssXml).toContain("https://jpjp.cl/blog/rss.xml");
  });
});
