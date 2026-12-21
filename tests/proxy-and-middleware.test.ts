import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createServerClientMock, getUserMock } = vi.hoisted(() => ({
  createServerClientMock: vi.fn(),
  getUserMock: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: createServerClientMock,
}));

import { updateSession } from "@/lib/supabase/middleware";
import { config as proxyConfig, proxy } from "@/proxy";

describe("src/proxy.ts y src/lib/supabase/middleware.ts", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key-demo");
    vi.stubEnv("ADMIN_EMAIL", "owner@example.test");
    vi.stubEnv("ADMIN_USER_ID", "uid-owner");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("configura matcher exclusivo para /dashboard y subrutas", () => {
    expect(proxyConfig.matcher).toEqual(["/dashboard", "/dashboard/:path*"]);
  });

  it("redirige /dashboard a /login si faltan variables de entorno de Supabase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    const dashboardReq = new NextRequest("https://jpjp.cl/dashboard/editor");
    const redirected = await proxy(dashboardReq);
    expect(redirected.status).toBe(307);
    expect(new URL(redirected.headers.get("location") ?? "").pathname).toBe(
      "/login"
    );

    const loginReq = new NextRequest("https://jpjp.cl/login");
    const allowed = await updateSession(loginReq);
    expect(allowed.status).toBe(200);
    expect(createServerClientMock).not.toHaveBeenCalled();
  });

  it("redirige a /login preservando cookies refrescadas cuando no hay sesión o no es admin", async () => {
    createServerClientMock.mockImplementation(
      (
        _url: string,
        _key: string,
        options: {
          cookies: {
            setAll: (
              cookies: Array<{
                name: string;
                value: string;
                options?: Record<string, unknown>;
              }>,
              headers: Record<string, string>
            ) => void;
          };
        }
      ) => ({
        auth: {
          getUser: async () => {
            options.cookies.setAll(
              [{ name: "sb-refresh-token", value: "cleared-or-rotated" }],
              { "x-auth-checked": "1" }
            );
            return getUserMock();
          },
        },
      })
    );

    // Caso 1: sin usuario
    getUserMock.mockResolvedValue({ data: { user: null } });
    const resUnauth = await proxy(new NextRequest("https://jpjp.cl/dashboard"));
    expect(resUnauth.status).toBe(307);
    expect(new URL(resUnauth.headers.get("location") ?? "").pathname).toBe(
      "/login"
    );
    expect(resUnauth.cookies.get("sb-refresh-token")?.value).toBe(
      "cleared-or-rotated"
    );

    // Caso 2: usuario autenticado pero distinto al admin
    getUserMock.mockResolvedValue({
      data: {
        user: {
          id: "uid-intruso",
          email: "otro@example.test",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
    });
    const resNonAdmin = await proxy(
      new NextRequest("https://jpjp.cl/dashboard/editor?type=blog")
    );
    expect(resNonAdmin.status).toBe(307);
    expect(new URL(resNonAdmin.headers.get("location") ?? "").pathname).toBe(
      "/login"
    );
    expect(resNonAdmin.cookies.get("sb-refresh-token")?.value).toBe(
      "cleared-or-rotated"
    );
  });

  it("permite acceso a /dashboard cuando el usuario autenticado es admin y propaga cookies/headers", async () => {
    createServerClientMock.mockImplementation(
      (
        _url: string,
        _key: string,
        options: {
          cookies: {
            getAll: () => unknown[];
            setAll: (
              cookies: Array<{
                name: string;
                value: string;
                options?: Record<string, unknown>;
              }>,
              headers: Record<string, string>
            ) => void;
          };
        }
      ) => ({
        auth: {
          getUser: async () => {
            options.cookies.getAll();
            options.cookies.setAll(
              [{ name: "sb-access-token", value: "fresh-token" }],
              { "x-session-refreshed": "true" }
            );
            return {
              data: {
                user: {
                  id: "uid-owner",
                  email: "owner@example.test",
                  email_confirmed_at: "2026-01-01T00:00:00Z",
                },
              },
            };
          },
        },
      })
    );

    const res = await proxy(new NextRequest("https://jpjp.cl/dashboard"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(res.cookies.get("sb-access-token")?.value).toBe("fresh-token");
    expect(res.headers.get("x-session-refreshed")).toBe("true");
  });
});
