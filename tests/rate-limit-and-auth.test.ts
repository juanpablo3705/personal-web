import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  headersMock,
  revalidatePathMock,
  redirectMock,
  resendSendMock,
  signInWithPasswordMock,
  signOutMock,
  getAuthenticatedAdminMock,
} = vi.hoisted(() => ({
  headersMock: vi.fn<() => Promise<Headers>>(),
  revalidatePathMock: vi.fn(),
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  resendSendMock: vi.fn(),
  signInWithPasswordMock: vi.fn(),
  signOutMock: vi.fn(),
  getAuthenticatedAdminMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("resend", () => ({
  Resend: class MockResend {
    emails = {
      send: resendSendMock,
    };
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: signInWithPasswordMock,
      signOut: signOutMock,
    },
  })),
}));

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("bloquea al superar el umbral y libera automáticamente al vencer la ventana", async () => {
    headersMock.mockResolvedValue(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1" })
    );

    const { checkRateLimit } = await import("@/lib/rate-limit");

    const first = await checkRateLimit({
      namespace: "test-ns",
      maxRequests: 2,
      windowMs: 60_000,
    });
    const second = await checkRateLimit({
      namespace: "test-ns",
      maxRequests: 2,
      windowMs: 60_000,
    });
    const blocked = await checkRateLimit({
      namespace: "test-ns",
      maxRequests: 2,
      windowMs: 60_000,
    });

    expect(first).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(second).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Otra IP no queda afectada por el bloqueo anterior
    headersMock.mockResolvedValue(new Headers({ "x-real-ip": "198.51.100.7" }));
    const otherIp = await checkRateLimit({
      namespace: "test-ns",
      maxRequests: 2,
      windowMs: 60_000,
    });
    expect(otherIp.allowed).toBe(true);

    // Al avanzar el reloj más allá de windowMs, la IP original se desbloquea
    headersMock.mockResolvedValue(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.10" })
    );
    vi.advanceTimersByTime(60_001);
    const unlocked = await checkRateLimit({
      namespace: "test-ns",
      maxRequests: 2,
      windowMs: 60_000,
    });
    expect(unlocked.allowed).toBe(true);
  });
});

describe("admin-auth (fail-closed)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("deniega siempre cuando no hay variables de entorno de administrador configuradas", async () => {
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.stubEnv("CONTACT_RECEIVER_EMAIL", "");
    vi.stubEnv("ADMIN_USER_ID", "");

    const { isAllowedAdminEmail, isAdminUser } = await import(
      "@/lib/supabase/admin-auth"
    );

    expect(isAllowedAdminEmail("owner@example.test")).toBe(false);
    expect(
      isAdminUser({
        id: "uid-1",
        email: "owner@example.test",
        email_confirmed_at: "2026-01-01T00:00:00Z",
      })
    ).toBe(false);
  });

  it("exige correo confirmado y coincidencia exacta de email y UID opcional", async () => {
    vi.stubEnv("ADMIN_EMAIL", "owner@example.test");
    vi.stubEnv("ADMIN_USER_ID", "uid-admin-1");

    const { isAllowedAdminEmail, isAdminUser } = await import(
      "@/lib/supabase/admin-auth"
    );

    expect(isAllowedAdminEmail("OWNER@example.test")).toBe(true);
    expect(isAllowedAdminEmail("otro@example.test")).toBe(false);

    expect(
      isAdminUser({
        id: "uid-admin-1",
        email: "owner@example.test",
        email_confirmed_at: undefined,
      })
    ).toBe(false);

    expect(
      isAdminUser({
        id: "uid-incorrecto",
        email: "owner@example.test",
        email_confirmed_at: "2026-01-01T00:00:00Z",
      })
    ).toBe(false);

    expect(
      isAdminUser({
        id: "uid-admin-1",
        email: "OWNER@example.test",
        email_confirmed_at: "2026-01-01T00:00:00Z",
      })
    ).toBe(true);
  });
});

describe("sendContactEmailAction", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T13:00:00.000Z"));
    headersMock.mockResolvedValue(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.55" })
    );
    vi.stubEnv("RESEND_API_KEY", "re_test_key_placeholder");
    vi.stubEnv("CONTACT_RECEIVER_EMAIL", "destinatario@example.test");
    vi.stubEnv("CONTACT_FROM_EMAIL", "Contacto <contacto@example.test>");
    resendSendMock.mockResolvedValue({ data: { id: "msg-1" }, error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("ignora bots que rellenan el campo honeypot sin invocar Resend", async () => {
    const { sendContactEmailAction } = await import("@/lib/actions/contacto");
    const formData = new FormData();
    formData.set("website", "https://spam.example");
    formData.set("nombre", "Bot");
    formData.set("email", "bot@example.test");
    formData.set("asunto", "Spam");
    formData.set("mensaje", "Mensaje automatizado");

    const result = await sendContactEmailAction(
      { success: false, message: null, error: null },
      formData
    );

    expect(result.success).toBe(true);
    expect(resendSendMock).not.toHaveBeenCalled();
  });

  it("valida campos con Zod y devuelve errores por campo sin llamar a Resend", async () => {
    const { sendContactEmailAction } = await import("@/lib/actions/contacto");
    const formData = new FormData();
    formData.set("nombre", "");
    formData.set("email", "correo-invalido");
    formData.set("asunto", "");
    formData.set("mensaje", "");

    const result = await sendContactEmailAction(
      { success: false, message: null, error: null },
      formData
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.nombre).toBeTruthy();
    expect(result.fieldErrors?.email).toBeTruthy();
    expect(result.fieldErrors?.asunto).toBeTruthy();
    expect(result.fieldErrors?.mensaje).toBeTruthy();
    expect(result.values?.email).toBe("correo-invalido");
    expect(resendSendMock).not.toHaveBeenCalled();
  });

  it("escapa HTML en el cuerpo, limpia saltos en asunto y respeta rate limit", async () => {
    const { sendContactEmailAction } = await import("@/lib/actions/contacto");

    const buildValidForm = () => {
      const fd = new FormData();
      fd.set("nombre", "Ana <Admin>");
      fd.set("email", "ana@example.test");
      fd.set("asunto", "Consulta\r\ninyectada");
      fd.set("mensaje", "Hola <script>alert(1)</script>");
      return fd;
    };

    const res1 = await sendContactEmailAction(
      { success: false, message: null, error: null },
      buildValidForm()
    );
    expect(res1.success).toBe(true);
    expect(resendSendMock).toHaveBeenCalledTimes(1);

    const payload = resendSendMock.mock.calls[0]?.[0] as {
      replyTo: string;
      subject: string;
      html: string;
    };
    expect(payload.replyTo).toBe("ana@example.test");
    expect(payload.subject).toBe("[Contacto Web] Consulta inyectada");
    expect(payload.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(payload.html).not.toContain("<script>");

    // 2ª y 3ª permitidas; 4ª bloqueada por rate limit (3 / 10 min)
    await sendContactEmailAction({ success: false, message: null, error: null }, buildValidForm());
    await sendContactEmailAction({ success: false, message: null, error: null }, buildValidForm());
    const limited = await sendContactEmailAction(
      { success: false, message: null, error: null },
      buildValidForm()
    );

    expect(limited.success).toBe(false);
    expect(limited.error).toContain("demasiados mensajes");
    expect(resendSendMock).toHaveBeenCalledTimes(3);
  });
});

describe("loginAction y logoutAction", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T14:00:00.000Z"));
    headersMock.mockResolvedValue(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.88" })
    );
    vi.stubEnv("ADMIN_EMAIL", "owner@example.test");
    vi.stubEnv("ADMIN_USER_ID", "uid-owner");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("rechaza correos no autorizados sin llamar a Supabase y aplica rate limit tras 5 intentos", async () => {
    const { loginAction } = await import("@/lib/actions/auth");

    for (let i = 0; i < 5; i++) {
      const fd = new FormData();
      fd.set("email", "intruso@example.test");
      fd.set("password", "secret123");
      const res = await loginAction({ error: null }, fd);
      expect(res.error).toContain("Credenciales incorrectas");
    }

    expect(signInWithPasswordMock).not.toHaveBeenCalled();

    const fdBlocked = new FormData();
    fdBlocked.set("email", "owner@example.test");
    fdBlocked.set("password", "secret123");
    const blocked = await loginAction({ error: null }, fdBlocked);
    expect(blocked.error).toContain("Demasiados intentos");
  });

  it("logoutAction cierra sesión y revalida solo /dashboard y /login (sin invalidar /)", async () => {
    signOutMock.mockResolvedValue({ error: null });
    const { logoutAction } = await import("@/lib/actions/auth");

    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout");
    expect(revalidatePathMock).toHaveBeenCalledWith("/login");
    expect(revalidatePathMock).not.toHaveBeenCalledWith("/", "layout");
  });
});

describe("savePostAction y uploadCvAction (autorización, sanitización y magic bytes)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("@/lib/supabase/admin-auth", () => ({
      getAuthenticatedAdmin: getAuthenticatedAdminMock,
    }));
  });

  afterEach(() => {
    vi.doUnmock("@/lib/supabase/admin-auth");
  });

  it("savePostAction bloquea usuarios no autorizados", async () => {
    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: {},
      user: null,
      isAuthorized: false,
    });

    const { savePostAction } = await import("@/lib/actions/posts");
    const fd = new FormData();
    fd.set("title", "Intento");
    const result = await savePostAction({ error: null }, fd);

    expect(result.error).toContain("No tienes autorización");
  });

  it("savePostAction genera slug limpio, sanitiza HTML antes de insertar y redirige a /dashboard", async () => {
    const insertMock = vi.fn().mockResolvedValue({ error: null });
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: null });
    const supabaseMock = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: maybeSingleMock,
          })),
        })),
        insert: insertMock,
      })),
    };

    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: supabaseMock,
      user: { id: "uid-owner", email: "owner@example.test" },
      isAuthorized: true,
    });

    const { savePostAction } = await import("@/lib/actions/posts");
    const fd = new FormData();
    fd.set("type", "blog");
    fd.set("status", "published");
    fd.set("title", "Arquitectura & Diseño: Guía 2026");
    fd.set("summary", "Resumen limpio");
    fd.set("content", '<p>Hola</p><script>alert("xss")</script>');

    await expect(savePostAction({ error: null }, fd)).rejects.toThrow(
      "NEXT_REDIRECT:/dashboard"
    );

    expect(insertMock).toHaveBeenCalledTimes(1);
    const inserted = insertMock.mock.calls[0]?.[0] as {
      slug: string;
      content: string;
      status: string;
    };
    expect(inserted.slug).toBe("arquitectura-diseno-guia-2026");
    expect(inserted.content).toBe("<p>Hola</p>");
    expect(inserted.status).toBe("published");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog");
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/blog/arquitectura-diseno-guia-2026"
    );
  });

  it("uploadCvAction rechaza archivos .pdf cuyos magic bytes no correspondan a PDF", async () => {
    const storageUploadMock = vi.fn();
    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: {
        storage: {
          from: vi.fn(() => ({
            upload: storageUploadMock,
          })),
        },
      },
      user: { id: "uid-owner", email: "owner@example.test" },
      isAuthorized: true,
    });

    const { uploadCvAction } = await import("@/lib/actions/cv");
    const fakePdf = new File(["<html>no soy pdf</html>"], "cv.pdf", {
      type: "application/pdf",
    });
    const fd = new FormData();
    fd.set("cv", fakePdf);

    const res = await uploadCvAction(
      { success: false, message: null, error: null },
      fd
    );

    expect(res.success).toBe(false);
    expect(res.error).toContain("documento PDF válido");
    expect(storageUploadMock).not.toHaveBeenCalled();
  });
});
