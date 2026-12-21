import { expect, test, type Page } from "@playwright/test";

async function waitForPageReady(page: Page) {
  await page.waitForSelector("html.fonts-ready", { timeout: 10_000 });
}

test.describe("Coreografía de scroll e interacción", () => {
  test("Perfil (/): Hero 1 oscuro sin menú -> Hero 2 blanco -> CV -> clic activo Perfil emite page:scroll-top -> rueda", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const shell = page.locator(".public-scope");
    const navbar = page.locator('header[data-site-navbar="true"]');
    const perfilLink = navbar.locator('a[href="/"]');

    // Estado inicial: Momento 0 (Hero 1 oscuro, menú oculto e inert)
    await expect(shell).toHaveClass(/theme-inverted/);
    await expect(navbar).toHaveAttribute("aria-hidden", "true");
    await expect(navbar).toHaveAttribute("inert", "");
    await expect(navbar).toHaveClass(/opacity-0/);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(2);

    // 1. Avance por teclado (ArrowDown) hacia Momento 1 (Hero 2 blanco + menú interactivo)
    await page.keyboard.press("ArrowDown");

    await expect(shell).toHaveClass(/theme-normal/);
    await expect(navbar).toHaveClass(/opacity-100/);
    await expect(navbar).not.toHaveAttribute("inert");
    await expect(navbar).not.toHaveAttribute("aria-hidden");
    await expect(perfilLink).toHaveAttribute("data-active-highlight", "true");

    // Esperar a que la animación de 500ms llegue a Hero 2
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const hero2 = document.querySelectorAll("main section")[1];
            const nav = document.querySelector<HTMLElement>(
              'header[data-site-navbar="true"]'
            );
            if (!hero2 || !nav) return 9999;
            return Math.abs(
              hero2.getBoundingClientRect().top -
                nav.getBoundingClientRect().height
            );
          }),
        { timeout: 4000 }
      )
      .toBeLessThanOrEqual(6);

    const hero2ScrollY = await page.evaluate(() => window.scrollY);
    expect(hero2ScrollY).toBeGreaterThan(100);

    // 2. Avance por teclado (PageDown) desde Hero 2 hacia el bloque CV tras la pausa de asentamiento (350ms)
    await expect
      .poll(
        async () => {
          const currentY = await page.evaluate(() => window.scrollY);
          if (currentY <= hero2ScrollY + 8) {
            await page.keyboard.press("PageDown");
          }
          return page.evaluate(() => {
            const cv = document.querySelector<HTMLElement>(
              '[data-home-cv="true"]'
            );
            const nav = document.querySelector<HTMLElement>(
              'header[data-site-navbar="true"]'
            );
            if (!cv || !nav) return 9999;
            return Math.abs(
              cv.getBoundingClientRect().top -
                nav.getBoundingClientRect().height
            );
          });
        },
        { intervals: [150, 200, 200, 200, 250], timeout: 5000 }
      )
      .toBeLessThanOrEqual(8);

    // 3. Clic en el enlace activo "Perfil" emite PAGE_SCROLL_TOP_EVENT y regresa al Paso 0
    await page.evaluate(() => {
      const win = window as Window & { __pageScrollTopCount?: number };
      win.__pageScrollTopCount = 0;
      window.addEventListener("page:scroll-top", () => {
        win.__pageScrollTopCount = (win.__pageScrollTopCount ?? 0) + 1;
      });
    });

    await perfilLink.click();

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as Window & { __pageScrollTopCount?: number })
              .__pageScrollTopCount ?? 0
        )
      )
      .toBeGreaterThanOrEqual(1);

    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 4000 })
      .toBeLessThanOrEqual(2);
    await expect(shell).toHaveClass(/theme-inverted/);
    await expect(navbar).toHaveAttribute("inert", "");
    await expect(navbar).toHaveAttribute("aria-hidden", "true");

    // 4. Avance por rueda desde Paso 0 vuelve a Hero 2 blanco con menú interactivo
    await expect
      .poll(
        async () => {
          const currentY = await page.evaluate(() => window.scrollY);
          if (currentY <= 4) {
            await page.mouse.wheel(0, 140);
          }
          return page.evaluate(() => {
            const hero2 = document.querySelectorAll("main section")[1];
            const nav = document.querySelector<HTMLElement>(
              'header[data-site-navbar="true"]'
            );
            if (!hero2 || !nav) return 9999;
            return Math.abs(
              hero2.getBoundingClientRect().top -
                nav.getBoundingClientRect().height
            );
          });
        },
        { intervals: [150, 200, 200, 200, 250], timeout: 5000 }
      )
      .toBeLessThanOrEqual(8);

    await expect(shell).toHaveClass(/theme-normal/);
    await expect(navbar).not.toHaveAttribute("inert");
    await expect(navbar).toHaveClass(/opacity-100/);
  });

  test("Perfil (/): prefers-reduced-motion desactiva limpiamente el secuestro de scroll paso a paso", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const reducedMatches = await page.evaluate(
      () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    expect(reducedMatches).toBe(true);

    const hero2TargetY = await page.evaluate(() => {
      const hero2 = document.querySelectorAll("main section")[1];
      const nav = document.querySelector<HTMLElement>(
        'header[data-site-navbar="true"]'
      );
      if (!hero2 || !nav) return 0;
      return Math.round(
        hero2.getBoundingClientRect().top +
          window.scrollY -
          nav.getBoundingClientRect().height
      );
    });
    expect(hero2TargetY).toBeGreaterThan(200);

    // Una rueda pequeña de 60px NO salta automáticamente hasta Hero 2: desplaza de forma nativa libre
    await page.mouse.wheel(0, 60);

    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 2000 })
      .toBeGreaterThan(0);

    const yAfterSmallWheel = await page.evaluate(() => window.scrollY);
    expect(yAfterSmallWheel).toBeLessThan(hero2TargetY * 0.5);
  });

  test("Ideas (/ideas): en Paso 0 (data-at-hero-step=true) el iframe de Bandcamp tiene pointer-events: none", async ({
    page,
  }) => {
    await page.goto("/ideas", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const article = page.locator('article[data-at-hero-step="true"]');
    const bandcampIframe = page.locator(
      'iframe[src*="bandcamp.com/EmbeddedPlayer"]'
    );

    await expect(article).toBeVisible();
    await expect(bandcampIframe).toHaveCount(1);
    await expect(bandcampIframe).toHaveCSS("pointer-events", "none");

    // Al salir del Paso 0 hacia el contenido, data-at-hero-step desaparece y el iframe vuelve a ser interactivo
    await page.keyboard.press("ArrowDown");
    await expect(
      page.locator('article[data-at-hero-step="true"]')
    ).toHaveCount(0);
    await expect(bandcampIframe).toHaveCSS("pointer-events", "auto");
  });
});
