import type { Metadata } from "next";
import { ContactoForm } from "@/components/ui/ContactoForm";
import { PageMiniHero } from "@/components/ui/PageMiniHero";
import { getCvPublicUrl } from "@/lib/cv";
import { buildSectionMetadata } from "@/lib/seo";

export const metadata: Metadata = buildSectionMetadata(
  "/contacto",
  "Formulario de contacto y enlaces directos para proyectos y colaboraciones."
);

export default function ContactoPage() {
  const cvPublicUrl = getCvPublicUrl();
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

  return (
    <section aria-labelledby="contacto-hero" className="-mb-20 pb-20">
      <PageMiniHero id="contacto-hero" centerContentWhenFits>
        Espacio de contacto, diálogo y encuentro.
      </PageMiniHero>

      <div
        data-mini-hero-content="true"
        className="grid w-full grid-cols-1 content-start items-start gap-y-14 md:grid-cols-12 md:gap-x-12 lg:gap-x-20"
      >
        {/* Columna izquierda: enlaces directos */}
        <nav
          aria-label="Enlaces directos de contacto"
          className="flex flex-col items-start gap-4 md:col-span-4"
        >
          {contactEmail && (
            <a
              href={`mailto:${contactEmail}`}
              className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
            >
              Correo electrónico &gt;
            </a>
          )}
          <a
            href="https://github.com/juanpablo3705"
            target="_blank"
            rel="noopener noreferrer"
            className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
          >
            Perfil de GitHub &gt;
          </a>
          <a
            href={cvPublicUrl}
            target="_blank"
            rel="noopener noreferrer"
            download="CV_JuanPabloOyanedel.pdf"
            className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
          >
            Descargar CV en PDF &gt;
          </a>
        </nav>

        <ContactoForm />
      </div>
    </section>
  );
}
