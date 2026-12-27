// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Post } from "@/lib/types/database";

const {
  usePathnameMock,
  usePublicShellMock,
  sendContactEmailActionMock,
  loginActionMock,
} = vi.hoisted(() => ({
  usePathnameMock: vi.fn<() => string>(),
  usePublicShellMock: vi.fn(),
  sendContactEmailActionMock: vi.fn(),
  loginActionMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: usePathnameMock,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/layout/PublicShell", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/components/layout/PublicShell")>();
  return {
    ...actual,
    usePublicShell: usePublicShellMock,
  };
});

vi.mock("@/lib/actions/contacto", () => ({
  sendContactEmailAction: sendContactEmailActionMock,
}));

vi.mock("@/lib/actions/auth", () => ({
  loginAction: loginActionMock,
}));

import LoginForm from "@/components/admin/LoginForm";
import { Navbar } from "@/components/layout/Navbar";
import { ProyectosCatalogSection } from "@/components/ui/CatalogWithModal";
import { ContactoForm } from "@/components/ui/ContactoForm";
import { PostModal } from "@/components/ui/PostModal";
import ErrorPage from "@/app/error";
import NotFound from "@/app/not-found";

function createSamplePosts(): Post[] {
  return [
    {
      id: "p-2",
      type: "project",
      status: "published",
      title: "Proyecto Nuevo",
      slug: "proyecto-nuevo",
      summary: "Resumen del proyecto más reciente",
      thumbnail_url: null,
      content: "<p>Contenido detallado del proyecto nuevo.</p>",
      created_at: "2026-12-10T15:00:00.000Z",
      updated_at: "2026-12-10T15:00:00.000Z",
    },
    {
      id: "p-1",
      type: "project",
      status: "published",
      title: "Proyecto Anterior",
      slug: "proyecto-anterior",
      summary: "Resumen del proyecto anterior",
      thumbnail_url: null,
      content: "<p>Contenido detallado del proyecto anterior.</p>",
      created_at: "2026-12-01T15:00:00.000Z",
      updated_at: "2026-12-01T15:00:00.000Z",
    },
  ];
}

describe("ContactoForm", () => {
  beforeEach(() => {
    sendContactEmailActionMock.mockReset();
  });

  it("expone etiquetas accesibles, honeypot oculto y errores de validación ARIA", async () => {
    const user = userEvent.setup();
    sendContactEmailActionMock.mockResolvedValue({
      success: false,
      message: null,
      error: "Por favor, ingresa tu nombre.",
      fieldErrors: {
        nombre: "Por favor, ingresa tu nombre.",
        email: "Por favor, ingresa un correo electrónico válido.",
      },
      values: {
        nombre: "",
        email: "mal-correo",
        asunto: "Hola",
        mensaje: "Texto",
      },
    });

    render(<ContactoForm />);

    const honeypot = document.getElementById("website");
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot?.parentElement).toHaveAttribute("aria-hidden", "true");

    await user.type(screen.getByLabelText("Correo electrónico"), "mal-correo");
    await user.click(screen.getByRole("button", { name: "Enviar mensaje >" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Por favor, ingresa tu nombre."
    );
    const nombreInput = screen.getByLabelText("Nombre");
    expect(nombreInput).toHaveAttribute("aria-invalid", "true");
    expect(nombreInput).toHaveAttribute("aria-describedby", "nombre-error");
  });

  it("anuncia el estado de envío exitoso mediante role='status'", async () => {
    const user = userEvent.setup();
    sendContactEmailActionMock.mockResolvedValue({
      success: true,
      message: "Tu mensaje ha sido enviado con éxito.",
      error: null,
    });

    render(<ContactoForm />);

    await user.type(screen.getByLabelText("Nombre"), "Juan");
    await user.type(screen.getByLabelText("Correo electrónico"), "juan@example.test");
    await user.type(screen.getByLabelText("Asunto"), "Consulta");
    await user.type(screen.getByLabelText("Mensaje"), "Hola mundo");
    await user.click(screen.getByRole("button", { name: "Enviar mensaje >" }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("¡Correo enviado con éxito!");
  });
});

describe("LoginForm", () => {
  beforeEach(() => {
    loginActionMock.mockReset();
  });

  it("mantiene contraseña siempre oculta con autocomplete correcto y muestra errores en role='alert'", async () => {
    const user = userEvent.setup();
    loginActionMock.mockResolvedValue({
      error: "Credenciales incorrectas.",
    });

    render(<LoginForm />);

    const emailInput = screen.getByLabelText("Correo electrónico");
    const passwordInput = screen.getByLabelText("Contraseña");

    expect(emailInput).toHaveAttribute("autocomplete", "username");
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveAttribute("autocomplete", "current-password");
    expect(screen.queryByRole("button", { name: /mostrar/i })).toBeNull();

    await user.type(emailInput, "admin@example.test");
    await user.type(passwordInput, "clave-incorrecta");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión >" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Credenciales incorrectas."
    );
  });
});

describe("Navbar", () => {
  it("oculta completamente el menú durante Hero 1 oscuro en / y no lista CMS", () => {
    usePathnameMock.mockReturnValue("/index");
    usePublicShellMock.mockReturnValue({
      pendingPathname: null,
      isInverted: true,
      isHomeDarkHero: true,
      isModalOpen: false,
      setModalOpen: vi.fn(),
      setCustomBg: vi.fn(),
      setHomeAtTop: vi.fn(),
    });

    render(<Navbar />);

    const header = document.querySelector('header[data-site-navbar="true"]');
    expect(header).toHaveAttribute("aria-hidden", "true");
    expect(header).toHaveAttribute("inert", "");
    expect(header).toHaveClass("opacity-0", "pointer-events-none");

    const perfilLink = document.querySelector('a[href="/"]');
    expect(perfilLink).toHaveAttribute("aria-current", "page");
    expect(perfilLink).not.toHaveAttribute("data-active-highlight");
    expect(document.querySelector('a[href="/login"]')).toBeNull();
    expect(document.querySelector('a[href="/dashboard"]')).toBeNull();
  });

  it("resalta la sección activa en subpáginas públicas y mantiene el menú visible", () => {
    usePathnameMock.mockReturnValue("/proyectos/mi-app");
    usePublicShellMock.mockReturnValue({
      pendingPathname: null,
      isInverted: false,
      isHomeDarkHero: false,
      isModalOpen: false,
      setModalOpen: vi.fn(),
      setCustomBg: vi.fn(),
      setHomeAtTop: vi.fn(),
    });

    render(<Navbar />);

    const header = document.querySelector('header[data-site-navbar="true"]');
    expect(header).toHaveClass("opacity-100");
    expect(header).not.toHaveAttribute("inert");

    const proyectosLink = screen.getByRole("link", { name: "Proyectos" });
    expect(proyectosLink).toHaveAttribute("aria-current", "page");
    expect(proyectosLink).toHaveAttribute("data-active-highlight", "true");
  });
});

describe("ProyectosCatalogSection + PostModal", () => {
  const setModalOpenMock = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    setModalOpenMock.mockReset();
    window.history.replaceState(null, "", "/proyectos");
    usePublicShellMock.mockReturnValue({
      pendingPathname: null,
      isInverted: false,
      isHomeDarkHero: false,
      isModalOpen: false,
      setModalOpen: setModalOpenMock,
      setCustomBg: vi.fn(),
      setHomeAtTop: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("abre el modal con enlace canónico, navega a < Anterior dentro del modal y cierra con Escape", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(<ProyectosCatalogSection posts={createSamplePosts()} />);

    fireEvent.click(screen.getByRole("button", { name: "Proyecto Nuevo >" }));
    expect(setModalOpenMock).toHaveBeenCalledWith(true);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(window.location.pathname).toBe("/proyectos/proyecto-nuevo");
    expect(
      screen.getByRole("heading", { name: "Proyecto Nuevo" })
    ).toBeInTheDocument();

    // Copiar vínculo canónico
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "Copiar vínculo https://jpjp.cl/proyectos/proyecto-nuevo",
        })
      );
      await Promise.resolve();
    });
    expect(writeTextMock).toHaveBeenCalledWith(
      "https://jpjp.cl/proyectos/proyecto-nuevo"
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Vínculo copiado al portapapeles"
    );

    // Navegar a entrada anterior sin desmontar el modal
    const prevButton = screen.getByRole("button", { name: "< Anterior" });
    expect(prevButton.tagName).toBe("BUTTON");
    fireEvent.click(prevButton);

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(window.location.pathname).toBe("/proyectos/proyecto-anterior");
    expect(
      screen.getByRole("heading", { name: "Proyecto Anterior" })
    ).toBeInTheDocument();

    // Cerrar con Escape y restaurar URL de catálogo
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.pathname).toBe("/proyectos");
  });

  it("renderiza el artículo completo en HTML SSR inicial para rutas directas por slug", () => {
    const sample = createSamplePosts()[0]!;
    const ssrHtml = renderToStaticMarkup(
      <PostModal
        post={sample}
        prevPost={{ slug: "proyecto-anterior", title: "Proyecto Anterior" }}
        nextPost={null}
        basePath="/proyectos"
        onCloseModal={() => {}}
        onSelectAdjacent={() => {}}
      />
    );

    expect(ssrHtml).toContain('role="dialog"');
    expect(ssrHtml).toContain('id="modal-post-title"');
    expect(ssrHtml).toContain("Proyecto Nuevo");
    expect(ssrHtml).toContain("Contenido detallado del proyecto nuevo.");
    expect(ssrHtml).toContain("https://jpjp.cl/proyectos/proyecto-nuevo");
  });
});

describe("NotFound (404) y ErrorPage (error boundary)", () => {
  it("NotFound muestra mensaje editorial en español, limpia modal abierto y enlaza a Perfil", () => {
    const setModalOpenSpy = vi.fn();
    usePublicShellMock.mockReturnValue({
      pendingPathname: null,
      isInverted: true,
      isHomeDarkHero: false,
      isModalOpen: true,
      setModalOpen: setModalOpenSpy,
      setCustomBg: vi.fn(),
      setHomeAtTop: vi.fn(),
    });

    render(<NotFound />);

    expect(setModalOpenSpy).toHaveBeenCalledWith(false);
    expect(screen.getByText("Error 404")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /La página o publicación solicitada no existe/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Volver a Perfil >" })
    ).toHaveAttribute("href", "/");
  });

  it("ErrorPage oculta detalles internos, registra en consola y ejecuta retry al reintentar", async () => {
    const user = userEvent.setup();
    const retrySpy = vi.fn();
    const setModalOpenSpy = vi.fn();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    usePublicShellMock.mockReturnValue({
      pendingPathname: null,
      isInverted: false,
      isHomeDarkHero: false,
      isModalOpen: true,
      setModalOpen: setModalOpenSpy,
      setCustomBg: vi.fn(),
      setHomeAtTop: vi.fn(),
    });

    render(
      <ErrorPage
        error={new Error("detalle_interno_sql_secreto")}
        retry={retrySpy}
      />
    );

    expect(setModalOpenSpy).toHaveBeenCalledWith(false);
    expect(
      screen.queryByText(/detalle_interno_sql_secreto/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /Ocurrió un problema temporal al cargar esta sección/i,
      })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reintentar >" }));
    expect(retrySpy).toHaveBeenCalledTimes(1);
    consoleSpy.mockRestore();
  });
});
