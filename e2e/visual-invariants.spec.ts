import { expect, test, type Locator, type Page } from "@playwright/test";

const NEGRO_CARBON = "rgb(14, 14, 14)";
const BLANCO_HUESO = "rgb(251, 251, 249)";

async function waitForPageReady(page: Page) {
  await page.waitForSelector("html.fonts-ready", { timeout: 10_000 });
}

async function assertCleanUnderlineFocus(locator: Locator, label: string) {
  const styles = await locator.evaluate((el) => {
    const computed = window.getComputedStyle(el);
    return {
      isActive: document.activeElement === el,
      outlineStyle: computed.outlineStyle,
      outlineColor: computed.outlineColor,
      boxShadow: computed.boxShadow,
      borderTopWidth: computed.borderTopWidth,
      borderRightWidth: computed.borderRightWidth,
      borderLeftWidth: computed.borderLeftWidth,
      borderBottomWidth: computed.borderBottomWidth,
    };
  });

  expect(styles.isActive, `${label} debe tener el foco activo`).toBe(true);
  // Sin recuadro de foco visible: outline transparente (conserva soporte forced-colors) o none
  const hasNoVisibleOutline =
    styles.outlineStyle === "none" ||
    styles.outlineColor === "rgba(0, 0, 0, 0)";
  expect(
    hasNoVisibleOutline,
    `${label} no debe dibujar recuadro de foco (style=${styles.outlineStyle}, color=${styles.outlineColor})`
  ).toBe(true);
  expect(styles.boxShadow, `${label} no debe tener box-shadow`).toBe("none");
  expect(styles.borderTopWidth, `${label} sin borde superior`).toBe("0px");
  expect(styles.borderRightWidth, `${label} sin borde derecho`).toBe("0px");
  expect(styles.borderLeftWidth, `${label} sin borde izquierdo`).toBe("0px");
  expect(styles.borderBottomWidth, `${label} con línea inferior`).toBe("1px");
}

test.describe("Invariantes de diseño por CSS computado", () => {
  test("Paleta monocromática estricta (#0e0e0e en Hero 1 y #fbfbf9 en Hero 2 y /contacto)", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const shell = page.locator(".public-scope");

    // Hero 1 oscuro: Negro Carbón #0e0e0e (nunca #000000) y texto Blanco Hueso #fbfbf9
    await expect(shell).toHaveCSS("background-color", NEGRO_CARBON);
    await expect(shell).toHaveCSS("color", BLANCO_HUESO);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      NEGRO_CARBON
    );

    // Transición a Hero 2 claro: Blanco Hueso #fbfbf9 (nunca #ffffff) y texto Negro Carbón #0e0e0e
    await page.keyboard.press("ArrowDown");
    await expect(shell).toHaveClass(/theme-normal/);
    await expect(shell).toHaveCSS("background-color", BLANCO_HUESO);
    await expect(shell).toHaveCSS("color", NEGRO_CARBON);

    // /contacto: Blanco Hueso #fbfbf9 y texto Negro Carbón #0e0e0e
    await page.goto("/contacto", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);
    await expect(shell).toHaveCSS("background-color", BLANCO_HUESO);
    await expect(shell).toHaveCSS("color", NEGRO_CARBON);
  });

  test("Tipografía local Avenir: ambos pesos (400 y 800) cargados vía document.fonts", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const fontStatus = await page.evaluate(async () => {
      await document.fonts.ready;
      const faces = Array.from(document.fonts).map((face) => ({
        family: face.family.replace(/^["']|["']$/g, ""),
        weight: face.weight,
        status: face.status,
      }));
      return {
        faces,
        romanLoaded: document.fonts.check('400 16px "AvenirLT-Roman"'),
        heavyLoaded: document.fonts.check('800 16px "Avenir LT 85 Heavy"'),
      };
    });

    expect(fontStatus.romanLoaded).toBe(true);
    expect(fontStatus.heavyLoaded).toBe(true);
    expect(
      fontStatus.faces.some(
        (f) => f.family === "AvenirLT-Roman" && f.status === "loaded"
      )
    ).toBe(true);
    expect(
      fontStatus.faces.some(
        (f) => f.family === "Avenir LT 85 Heavy" && f.status === "loaded"
      )
    ).toBe(true);
  });

  test("Formularios .underline-field en /contacto y /login: foco sin recuadro por clic y por teclado (Tab)", async ({
    page,
  }) => {
    // 1. /contacto: inputs y textarea por clic y por tabulación
    await page.goto("/contacto", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const nombre = page.getByLabel("Nombre", { exact: true });
    const emailContacto = page.getByLabel("Correo electrónico", {
      exact: true,
    });
    const asunto = page.getByLabel("Asunto", { exact: true });
    const mensaje = page.getByLabel("Mensaje", { exact: true });

    await nombre.scrollIntoViewIfNeeded();
    await nombre.click();
    await assertCleanUnderlineFocus(nombre, "/contacto Nombre (clic)");

    await page.keyboard.press("Tab");
    await assertCleanUnderlineFocus(
      emailContacto,
      "/contacto Correo electrónico (Tab)"
    );

    await page.keyboard.press("Tab");
    await assertCleanUnderlineFocus(asunto, "/contacto Asunto (Tab)");

    await page.keyboard.press("Tab");
    await assertCleanUnderlineFocus(mensaje, "/contacto Mensaje (Tab)");

    await emailContacto.click();
    await assertCleanUnderlineFocus(
      emailContacto,
      "/contacto Correo electrónico (clic)"
    );

    await asunto.click();
    await assertCleanUnderlineFocus(asunto, "/contacto Asunto (clic)");

    await mensaje.click();
    await assertCleanUnderlineFocus(mensaje, "/contacto Mensaje (clic)");

    // 2. /login: inputs por clic y por tabulación
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    const emailLogin = page.getByLabel("Correo electrónico");
    const passwordLogin = page.getByLabel("Contraseña");

    await emailLogin.click();
    await assertCleanUnderlineFocus(
      emailLogin,
      "/login Correo electrónico (clic)"
    );

    await page.keyboard.press("Tab");
    await assertCleanUnderlineFocus(passwordLogin, "/login Contraseña (Tab)");

    await passwordLogin.click();
    await assertCleanUnderlineFocus(passwordLogin, "/login Contraseña (clic)");
  });
});
