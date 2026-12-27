import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { revalidatePathMock, redirectMock, getAuthenticatedAdminMock } =
  vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    redirectMock: vi.fn((url: string): never => {
      throw new Error(`NEXT_REDIRECT:${url}`);
    }),
    getAuthenticatedAdminMock: vi.fn(),
  }));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("@/lib/supabase/admin-auth", () => ({
  getAuthenticatedAdmin: getAuthenticatedAdminMock,
}));

import {
  deletePostAction,
  savePostAction,
  togglePostStatusAction,
  uploadMediaAction,
} from "@/lib/actions/posts";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const OTHER_UUID = "22222222-2222-4222-8222-222222222222";
const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe("savePostAction (colisiones, validación Zod y limpieza de huérfanos)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T15:12:34.567Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("rechaza entradas inválidas por Zod o thumbnail_url sin HTTPS", async () => {
    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: {},
      user: { id: "uid-admin" },
      isAuthorized: true,
    });

    const missingTitle = new FormData();
    missingTitle.set("type", "blog");
    missingTitle.set("status", "draft");
    missingTitle.set("title", "   ");
    const res1 = await savePostAction({ error: null }, missingTitle);
    expect(res1.error).toBe("El título es obligatorio.");

    const unsafeThumb = new FormData();
    unsafeThumb.set("type", "project");
    unsafeThumb.set("status", "published");
    unsafeThumb.set("title", "Proyecto válido");
    unsafeThumb.set("thumbnail_url", "http://inseguro.example/img.png");
    const res2 = await savePostAction({ error: null }, unsafeThumb);
    expect(res2.error).toContain("HTTPS");

    const invalidId = new FormData();
    invalidId.set("id", "no-es-uuid");
    invalidId.set("type", "blog");
    invalidId.set("status", "draft");
    invalidId.set("title", "Título");
    const res3 = await savePostAction({ error: null }, invalidId);
    expect(res3.error).toContain("Identificador");
  });

  it("añade sufijo numérico de 4 dígitos cuando el slug ya pertenece a otra entrada", async () => {
    const insertMock = vi.fn().mockResolvedValue({ error: null });
    const supabaseMock = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: OTHER_UUID, slug: "mi-post" },
            }),
          })),
        })),
        insert: insertMock,
      })),
    };

    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: supabaseMock,
      user: { id: "uid-admin" },
      isAuthorized: true,
    });

    const fd = new FormData();
    fd.set("type", "blog");
    fd.set("status", "draft");
    fd.set("title", "Mi Post");

    await expect(savePostAction({ error: null }, fd)).rejects.toThrow(
      "NEXT_REDIRECT:/dashboard"
    );

    const expectedSuffix = Date.now().toString().slice(-4);
    const inserted = insertMock.mock.calls[0]?.[0] as { slug: string };
    expect(inserted.slug).toBe(`mi-post-${expectedSuffix}`);
  });

  it("al editar limpia solo las imágenes huérfanas en Storage y revalida slug anterior y nuevo", async () => {
    const removeMock = vi.fn().mockResolvedValue({ error: null });
    const updateEqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn(() => ({ eq: updateEqMock }));

    let postsSelectCall = 0;
    const supabaseMock = {
      from: vi.fn(() => ({
        select: vi.fn(() => {
          postsSelectCall += 1;
          // 1ª llamada: lookup de colisión de slug
          if (postsSelectCall === 1) {
            return {
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({ data: null }),
              })),
            };
          }
          // 2ª llamada: obtener estado anterior del post editado
          if (postsSelectCall === 2) {
            return {
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    slug: "slug-viejo",
                    thumbnail_url:
                      "https://demo.supabase.co/storage/v1/object/public/media/thumbnails/vieja.webp",
                    content:
                      '<p><img src="https://demo.supabase.co/storage/v1/object/public/media/content/huerfana.png" /><img src="https://demo.supabase.co/storage/v1/object/public/media/content/compartida.png" /></p>',
                  },
                }),
              })),
            };
          }
          // 3ª llamada: cleanupOrphanMediaPaths lista referencias activas en todos los posts
          return Promise.resolve({
            data: [
              {
                thumbnail_url:
                  "https://demo.supabase.co/storage/v1/object/public/media/thumbnails/nueva.webp",
                content:
                  '<p><img src="https://demo.supabase.co/storage/v1/object/public/media/content/compartida.png" /></p>',
              },
            ],
          });
        }),
        update: updateMock,
      })),
      storage: {
        from: vi.fn(() => ({
          remove: removeMock,
        })),
      },
    };

    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: supabaseMock,
      user: { id: "uid-admin" },
      isAuthorized: true,
    });

    const fd = new FormData();
    fd.set("id", VALID_UUID);
    fd.set("type", "project");
    fd.set("status", "published");
    fd.set("title", "Proyecto Actualizado");
    fd.set("slug", "slug-nuevo");
    fd.set(
      "thumbnail_url",
      "https://demo.supabase.co/storage/v1/object/public/media/thumbnails/nueva.webp"
    );
    fd.set("content", "<p>Contenido sin imágenes viejas</p>");

    await expect(savePostAction({ error: null }, fd)).rejects.toThrow(
      "NEXT_REDIRECT:/dashboard"
    );

    expect(removeMock).toHaveBeenCalledTimes(1);
    const removedPaths = removeMock.mock.calls[0]?.[0] as string[];
    expect(removedPaths).toEqual(
      expect.arrayContaining(["thumbnails/vieja.webp", "content/huerfana.png"])
    );
    // La imagen referenciada por otro post NO se borra
    expect(removedPaths).not.toContain("content/compartida.png");

    expect(revalidatePathMock).toHaveBeenCalledWith("/proyectos/slug-nuevo");
    expect(revalidatePathMock).toHaveBeenCalledWith("/proyectos/slug-viejo");
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemap.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/rss.xml");
  });
});

describe("uploadMediaAction, togglePostStatusAction y deletePostAction", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("uploadMediaAction valida autorización, formato y magic bytes antes de subir", async () => {
    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: {},
      user: null,
      isAuthorized: false,
    });
    expect((await uploadMediaAction(new FormData())).error).toContain(
      "No tienes autorización"
    );

    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const getPublicUrlMock = vi.fn((path: string) => ({
      data: {
        publicUrl: `https://demo.supabase.co/storage/v1/object/public/media/${path}`,
      },
    }));

    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: {
        storage: {
          from: vi.fn(() => ({
            upload: uploadMock,
            getPublicUrl: getPublicUrlMock,
          })),
        },
      },
      user: { id: "uid-admin" },
      isAuthorized: true,
    });

    // Rechaza SVG
    const svgFd = new FormData();
    svgFd.set(
      "file",
      new File(["<svg/>"], "icono.svg", { type: "image/svg+xml" })
    );
    expect((await uploadMediaAction(svgFd)).error).toContain("no permitido");

    // Rechaza PNG falsificado
    const fakePngFd = new FormData();
    fakePngFd.set(
      "file",
      new File(["esto-no-es-png-valido"], "fake.png", { type: "image/png" })
    );
    expect((await uploadMediaAction(fakePngFd)).error).toContain(
      "no corresponde a una imagen válida"
    );

    // Sube PNG válido y normaliza carpeta no permitida a "uploads"
    const validFd = new FormData();
    validFd.set(
      "file",
      new File([VALID_PNG_BYTES], "Mi Portada.PNG", { type: "image/png" })
    );
    validFd.set("folder", "../hack");
    const ok = await uploadMediaAction(validFd);
    expect(ok.error).toBeNull();
    expect(ok.url).toMatch(
      /\/storage\/v1\/object\/public\/media\/uploads\/\d+-mi-portada\.png$/
    );
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(uploadMock).toHaveBeenCalledWith(
      expect.stringMatching(/^uploads\/\d+-mi-portada\.png$/),
      expect.any(Uint8Array),
      expect.objectContaining({
        upsert: false,
        contentType: "image/png",
        cacheControl: "31536000",
      })
    );
  });

  it("togglePostStatusAction alterna estado y revalida rutas correspondientes", async () => {
    const updateMock = vi.fn(() => ({
      eq: vi.fn(() => ({
        select: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { slug: "entrada-1", type: "blog" },
            error: null,
          }),
        })),
      })),
    }));

    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: { from: vi.fn(() => ({ update: updateMock })) },
      user: { id: "uid-admin" },
      isAuthorized: true,
    });

    const invalidRes = await togglePostStatusAction("bad-id", "draft");
    expect(invalidRes.error).toBe("Parámetros inválidos.");

    const okRes = await togglePostStatusAction(VALID_UUID, "draft");
    expect(okRes.error).toBeNull();
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "published" })
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/entrada-1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemap.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/rss.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
  });

  it("deletePostAction elimina la fila, limpia imágenes huérfanas y tolera fallo de Storage (best-effort)", async () => {
    const removeMock = vi
      .fn()
      .mockResolvedValue({ error: { message: "storage ocupado" } });
    const consoleErrSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    let selectCount = 0;
    const supabaseMock = {
      from: vi.fn(() => ({
        select: vi.fn(() => {
          selectCount += 1;
          if (selectCount === 1) {
            return {
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    slug: "proyecto-borrado",
                    type: "project",
                    thumbnail_url:
                      "https://demo.supabase.co/storage/v1/object/public/media/thumbnails/eliminada.webp",
                    content:
                      '<img src="https://demo.supabase.co/storage/v1/object/public/media/content/solo-aqui.png" />',
                  },
                }),
              })),
            };
          }
          return Promise.resolve({ data: [] });
        }),
        delete: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({ error: null }),
        })),
      })),
      storage: {
        from: vi.fn(() => ({
          remove: removeMock,
        })),
      },
    };

    getAuthenticatedAdminMock.mockResolvedValue({
      supabase: supabaseMock,
      user: { id: "uid-admin" },
      isAuthorized: true,
    });

    const res = await deletePostAction(VALID_UUID);
    expect(res.error).toBeNull();
    expect(removeMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        "thumbnails/eliminada.webp",
        "content/solo-aqui.png",
      ])
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      "/proyectos/proyecto-borrado"
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemap.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/blog/rss.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
    consoleErrSpy.mockRestore();
  });
});
