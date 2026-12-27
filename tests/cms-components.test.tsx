// @vitest-environment happy-dom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_CV_FILE_BYTES,
  SERVER_ACTION_UPLOAD_LIMIT_BYTES,
} from "@/lib/media-validation";
import type { Post } from "@/lib/types/database";

const {
  savePostActionMock,
  uploadMediaActionMock,
  togglePostStatusActionMock,
  deletePostActionMock,
  uploadCvActionMock,
  revalidateCvActionMock,
  storageUploadMock,
  storageGetPublicUrlMock,
} = vi.hoisted(() => ({
  savePostActionMock: vi.fn(),
  uploadMediaActionMock: vi.fn(),
  togglePostStatusActionMock: vi.fn(),
  deletePostActionMock: vi.fn(),
  uploadCvActionMock: vi.fn(),
  revalidateCvActionMock: vi.fn(),
  storageUploadMock: vi.fn(),
  storageGetPublicUrlMock: vi.fn(),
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

vi.mock("@/components/admin/TiptapEditor", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/components/admin/TiptapEditor")>();
  return {
    ...actual,
    default: ({
      content,
      onChange,
    }: {
      content: string;
      onChange: (html: string) => void;
    }) => (
      <textarea
        aria-label="Contenido mock"
        value={content}
        onChange={(e) => onChange(e.target.value)}
      />
    ),
  };
});

vi.mock("@/lib/actions/posts", () => ({
  savePostAction: savePostActionMock,
  uploadMediaAction: uploadMediaActionMock,
  togglePostStatusAction: togglePostStatusActionMock,
  deletePostAction: deletePostActionMock,
}));

vi.mock("@/lib/actions/cv", () => ({
  uploadCvAction: uploadCvActionMock,
  revalidateCvAction: revalidateCvActionMock,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(() => ({
    storage: {
      from: vi.fn(() => ({
        upload: storageUploadMock,
        getPublicUrl: storageGetPublicUrlMock,
      })),
    },
  })),
}));

vi.mock("@/components/ui/PageMiniHero", () => ({
  PageMiniHero: ({
    id,
    children,
  }: {
    id?: string;
    children: ReactNode;
  }) => <h1 id={id}>{children}</h1>,
}));

vi.mock("@/components/ui/ContactoForm", () => ({
  ContactoForm: () => <div data-testid="contacto-form-mock" />,
}));

import ContactoPage from "@/app/(public)/contacto/page";
import CvUploader from "@/components/admin/CvUploader";
import PostEditorForm, {
  resolveNextSlugOnTitleChange,
} from "@/components/admin/PostEditorForm";
import PostList from "@/components/admin/PostList";
import { deriveDefaultImageAlt } from "@/components/admin/TiptapEditor";

const VALID_PNG_HEADER = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_PDF_HEADER = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a,
]);

function makeLargeFile(header: Uint8Array, sizeBytes: number, name: string, type: string): File {
  const bytes = new Uint8Array(sizeBytes);
  bytes.set(header, 0);
  return new File([bytes], name, { type });
}

function setInputFile(input: HTMLInputElement, file: File) {
  const dt = new DataTransfer();
  dt.items.add(file);
  // Usar el setter nativo de HTMLInputElement.files (sin Object.defineProperty)
  // para que new FormData(form).get("cv") lea el archivo real en happy-dom.
  input.files = dt.files;
  fireEvent.change(input);
}

const EXISTING_POST: Post = {
  id: "11111111-1111-4111-8111-111111111111",
  type: "project",
  status: "published",
  title: "Proyecto Original",
  slug: "proyecto-original",
  summary: "Resumen original",
  thumbnail_url: null,
  content: "<p>Contenido inicial</p>",
  created_at: "2026-12-01T15:00:00.000Z",
  updated_at: "2026-12-01T15:00:00.000Z",
};

describe("PostEditorForm (congelado de slug y subida de portada)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageUploadMock.mockResolvedValue({ error: null });
    storageGetPublicUrlMock.mockImplementation((filePath: string) => ({
      data: {
        publicUrl: `https://demo.supabase.co/storage/v1/object/public/media/${filePath}`,
      },
    }));
  });

  it("autogenera slug al crear una entrada nueva y respeta bloqueo ante edición manual de slug", async () => {
    const user = userEvent.setup();
    render(<PostEditorForm defaultType="blog" />);

    const titleInput = screen.getByLabelText("Título");
    expect(titleInput).toHaveClass("underline-field");

    await user.type(titleInput, "Diseño & Código 2026");

    const hiddenSlug = document.querySelector<HTMLInputElement>(
      'input[name="slug"]'
    );
    expect(hiddenSlug?.value).toBe("diseno-codigo-2026");
    expect(screen.getByText("/blog/diseno-codigo-2026")).toBeInTheDocument();

    // Si el slug fue editado manualmente, no se sobreescribe al cambiar el título
    expect(
      resolveNextSlugOnTitleChange({
        currentSlug: "slug-personalizado",
        nextTitle: "Diseño & Código 2026 extra",
        isEditingExisting: false,
        isSlugManuallyEdited: true,
      })
    ).toBe("slug-personalizado");
  });

  it("mantiene congelado el slug al editar una entrada existente", async () => {
    const user = userEvent.setup();
    render(<PostEditorForm initialPost={EXISTING_POST} />);

    const titleInput = screen.getByLabelText("Título");
    const hiddenSlug = document.querySelector<HTMLInputElement>(
      'input[name="slug"]'
    );

    expect(hiddenSlug?.value).toBe("proyecto-original");

    await user.clear(titleInput);
    await user.type(titleInput, "Título Completamente Nuevo");

    // El slug permanece congelado para no romper URLs ya compartidas
    expect(hiddenSlug?.value).toBe("proyecto-original");
    expect(screen.getByText("/proyectos/proyecto-original")).toBeInTheDocument();

    expect(
      resolveNextSlugOnTitleChange({
        currentSlug: "congelado",
        nextTitle: "Otro Título",
        isEditingExisting: true,
        isSlugManuallyEdited: false,
      })
    ).toBe("congelado");
  });

  it("bifurca la subida de portada en 3.8 MB entre Server Action y Supabase Storage directo", async () => {
    uploadMediaActionMock.mockResolvedValue({
      url: "https://demo.supabase.co/storage/v1/object/public/media/thumbnails/1700000000000-chica.png",
      error: null,
    });

    render(<PostEditorForm defaultType="project" />);
    const fileInput = document.getElementById(
      "thumbnail-input"
    ) as HTMLInputElement;

    // <= 3.8 MB -> usa uploadMediaAction
    const smallPng = new File([VALID_PNG_HEADER], "chica.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [smallPng] } });

    await waitFor(() => {
      expect(uploadMediaActionMock).toHaveBeenCalledTimes(1);
    });
    expect(storageUploadMock).not.toHaveBeenCalled();
    expect(screen.getByAltText("Vista previa de portada")).toBeInTheDocument();

    // Quitar imagen limpia la vista previa
    fireEvent.click(screen.getByRole("button", { name: "Quitar >" }));
    expect(screen.queryByAltText("Vista previa de portada")).toBeNull();

    // > 3.8 MB -> sube directo a Supabase Storage tras validar magic bytes
    const largePng = makeLargeFile(
      VALID_PNG_HEADER,
      SERVER_ACTION_UPLOAD_LIMIT_BYTES + 1024,
      "grande.png",
      "image/png"
    );
    fireEvent.change(fileInput, { target: { files: [largePng] } });

    await waitFor(() => {
      expect(storageUploadMock).toHaveBeenCalledTimes(1);
    });
    expect(storageUploadMock).toHaveBeenCalledWith(
      expect.stringMatching(/^thumbnails\/\d+-grande\.png$/),
      largePng,
      expect.objectContaining({
        upsert: false,
        contentType: "image/png",
        cacheControl: "31536000",
      })
    );
    expect(uploadMediaActionMock).toHaveBeenCalledTimes(1);
    expect(screen.getByAltText("Vista previa de portada")).toBeInTheDocument();
  });

  it("protege borradores sin guardar ante beforeunload y navegación accidental, y deriva alt limpio", async () => {
    const user = userEvent.setup();
    const confirmMock = vi.fn<() => boolean>();
    vi.stubGlobal("confirm", confirmMock);

    expect(deriveDefaultImageAlt("diagrama_red-v2.webp")).toBe(
      "diagrama red v2"
    );
    expect(deriveDefaultImageAlt("captura.PNG")).toBe("captura");

    window.history.replaceState(null, "", "/dashboard/editor?type=blog");
    render(<PostEditorForm defaultType="blog" />);

    // Sin cambios: clic en "< Cancelar" NO pide confirmación
    const cancelLink = screen.getByRole("link", { name: "< Cancelar" });
    const cleanClick = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    cancelLink.dispatchEvent(cleanClick);
    expect(confirmMock).not.toHaveBeenCalled();

    // Restaurar la URL del editor tras la navegación simulada de happy-dom
    window.history.replaceState(null, "", "/dashboard/editor?type=blog");

    // Con cambios sin guardar: beforeunload se intercepta y clic en enlace pide confirmación
    await user.type(screen.getByLabelText("Título"), "Borrador en progreso");

    const unloadEvent = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);

    confirmMock.mockReturnValueOnce(false);
    const blockedClick = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    cancelLink.dispatchEvent(blockedClick);
    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(blockedClick.defaultPrevented).toBe(true);

    confirmMock.mockReturnValueOnce(true);
    const allowedClick = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    cancelLink.dispatchEvent(allowedClick);
    expect(confirmMock).toHaveBeenCalledTimes(2);
    expect(allowedClick.defaultPrevented).toBe(false);

    vi.unstubAllGlobals();
  });
});

describe("PostList (filtros, toggle de estado y borrado)", () => {
  const posts: Post[] = [
    EXISTING_POST,
    {
      ...EXISTING_POST,
      id: "22222222-2222-4222-8222-222222222222",
      type: "blog",
      status: "draft",
      title: "Borrador de Blog",
      slug: "borrador-de-blog",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("filtra por tipo, ejecuta toggle de estado y respeta confirmación al eliminar", async () => {
    const user = userEvent.setup();
    togglePostStatusActionMock.mockResolvedValue({ error: null });
    deletePostActionMock.mockResolvedValue({ error: null });
    const confirmMock = vi.fn<() => boolean>();
    vi.stubGlobal("confirm", confirmMock);

    render(<PostList posts={posts} />);

    expect(screen.getByText("Publicaciones (2)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Blog" }));
    expect(screen.getByText("Publicaciones (1)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getByText("Publicaciones (2)")).toBeInTheDocument();

    // Toggle estado (hay vista desktop y móvil en DOM, tomamos el primero)
    const publishButtons = screen.getAllByRole("button", {
      name: /Publicar Borrador de Blog/i,
    });
    await user.click(publishButtons[0]!);
    await waitFor(() => {
      expect(togglePostStatusActionMock).toHaveBeenCalledWith(
        "22222222-2222-4222-8222-222222222222",
        "draft"
      );
    });

    // Eliminar cancelado no llama a deletePostAction
    confirmMock.mockReturnValueOnce(false);
    const deleteButtons = screen.getAllByRole("button", {
      name: /Eliminar Proyecto Original/i,
    });
    await user.click(deleteButtons[0]!);
    expect(deletePostActionMock).not.toHaveBeenCalled();

    // Eliminar confirmado sí llama a deletePostAction
    confirmMock.mockReturnValueOnce(true);
    await user.click(deleteButtons[0]!);
    await waitFor(() => {
      expect(deletePostActionMock).toHaveBeenCalledWith(EXISTING_POST.id);
    });
  });
});

describe("CvUploader (bifurcación 3.8 MB y validación binaria de PDF)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageUploadMock.mockResolvedValue({ error: null });
    revalidateCvActionMock.mockResolvedValue(undefined);
    uploadCvActionMock.mockResolvedValue({
      success: true,
      message: "CV actualizado correctamente",
      error: null,
    });
  });

  it("usa Server Action para PDF <= 3.8 MB y Storage directo + revalidateCvAction para PDF > 3.8 MB", async () => {
    const user = userEvent.setup();
    render(<CvUploader />);

    const fileInput = document.getElementById(
      "cv-file-input"
    ) as HTMLInputElement;

    // 1. PDF pequeño (<= 3.8 MB) -> Server Action uploadCvAction
    const smallPdf = new File([VALID_PDF_HEADER], "cv-chico.pdf", {
      type: "application/pdf",
    });
    setInputFile(fileInput, smallPdf);
    expect(screen.getByText("cv-chico.pdf")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Confirmar subida >" }));

    await waitFor(() => {
      expect(uploadCvActionMock).toHaveBeenCalledTimes(1);
    });
    expect(storageUploadMock).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "CV actualizado correctamente"
    );

    // 2. PDF grande (> 3.8 MB) con magic bytes válidos -> Storage directo + revalidateCvAction
    const largePdf = makeLargeFile(
      VALID_PDF_HEADER,
      SERVER_ACTION_UPLOAD_LIMIT_BYTES + 2048,
      "cv-grande.pdf",
      "application/pdf"
    );
    setInputFile(fileInput, largePdf);
    await user.click(screen.getByRole("button", { name: "Confirmar subida >" }));

    await waitFor(() => {
      expect(storageUploadMock).toHaveBeenCalledWith(
        "cv_actual.pdf",
        largePdf,
        expect.objectContaining({ upsert: true, contentType: "application/pdf" })
      );
      expect(revalidateCvActionMock).toHaveBeenCalledTimes(1);
    });
    expect(uploadCvActionMock).toHaveBeenCalledTimes(1);

    // 3. PDF grande (> 3.8 MB) falsificado -> rechazado antes de subir a Storage
    const spoofedLargePdf = makeLargeFile(
      new TextEncoder().encode("<html>no-pdf</html>"),
      SERVER_ACTION_UPLOAD_LIMIT_BYTES + 2048,
      "falso.pdf",
      "application/pdf"
    );
    setInputFile(fileInput, spoofedLargePdf);
    await user.click(screen.getByRole("button", { name: "Confirmar subida >" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "no corresponde a un PDF válido"
    );
    expect(storageUploadMock).toHaveBeenCalledTimes(1);

    // 4. Error de Supabase Storage en PDF > 3.8 MB muestra alerta y no revalida
    storageUploadMock.mockResolvedValueOnce({
      error: { message: "Storage down" },
    });
    setInputFile(fileInput, largePdf);
    await user.click(screen.getByRole("button", { name: "Confirmar subida >" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo subir el CV en este momento."
    );
    expect(revalidateCvActionMock).toHaveBeenCalledTimes(1);

    // 5. Formato no PDF y archivo > 15 MB son rechazados antes de subir, y Cancelar limpia selección
    const invalidFormat = new File(["hola"], "nota.txt", {
      type: "text/plain",
    });
    setInputFile(fileInput, invalidFormat);
    await user.click(screen.getByRole("button", { name: "Confirmar subida >" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El archivo debe estar en formato PDF (.pdf)."
    );

    const oversizedPdf = makeLargeFile(
      VALID_PDF_HEADER,
      MAX_CV_FILE_BYTES + 1024,
      "gigante.pdf",
      "application/pdf"
    );
    setInputFile(fileInput, oversizedPdf);
    await user.click(screen.getByRole("button", { name: "Confirmar subida >" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "supera el máximo permitido (15 MB)"
    );

    await user.click(screen.getByRole("button", { name: "Cancelar >" }));
    expect(screen.queryByText("gigante.pdf")).toBeNull();
  });
});

describe("ContactoPage (parametrización NEXT_PUBLIC_CONTACT_EMAIL)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("muestra el enlace mailto: cuando NEXT_PUBLIC_CONTACT_EMAIL está definida y lo omite limpiamente si falta", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "contacto@ejemplo.test");
    const { unmount } = render(<ContactoPage />);

    const mailLink = screen.getByRole("link", { name: "Correo electrónico >" });
    expect(mailLink).toHaveAttribute("href", "mailto:contacto@ejemplo.test");
    unmount();

    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    render(<ContactoPage />);

    expect(
      screen.queryByRole("link", { name: "Correo electrónico >" })
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: "Perfil de GitHub >" })
    ).toBeInTheDocument();
  });
});
