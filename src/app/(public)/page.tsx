import { getCvPublicUrl } from "@/lib/cv";

type ExperienciaItem = {
  id: string;
  organizacion: string;
  periodo: string;
  cargo: string;
  ubicacion: string;
  puntos: string[];
};

type EducacionItem = {
  id: string;
  institucion: string;
  periodo: string;
  carrera: string;
  puntos?: string[];
};

const EXPERIENCIA_LABORAL: ExperienciaItem[] = [
  {
    id: "exp-1",
    organizacion: "Estudio de arquitectura 890 ARQ SpA.",
    periodo: "2024 - 2026",
    cargo:
      "Comunicación organizacional, soporte informático y atención al cliente",
    ubicacion: "Valparaíso",
    puntos: [
      "Encargado de comunicaciones y marketing digital para difusión de marca.",
      "Soporte técnico TI integral. Gestión de actualizaciones y mantenimiento de sitio web.",
      "Administración de plataforma CRM HubSpot para el registro, seguimiento y resolución de incidencias en flujos de atención y datos de clientes.",
      "Atención al cliente enfocada en la elaboración de presupuestos de proyectos y visitas en terreno.",
    ],
  },
  {
    id: "exp-2",
    organizacion: "Transportes Travel Tours LTDA.",
    periodo: "2018 - 2020",
    cargo: "Analista de licitaciones públicas y soporte informático",
    ubicacion: "Viña del Mar",
    puntos: [
      "Evaluación y postulación a procesos en Mercado Público (L1, LE, LP, Convenio Marco y Trato Directo), gestionando bases administrativas, ofertas económicas y administración de garantías.",
      "Implementación integral de plataforma Zoho One: gestión de actualizaciones, resolución de incidencias y capacitación de usuarios para optimizar procesos.",
    ],
  },
  {
    id: "exp-3",
    organizacion: "Betazeta Networks S.A",
    periodo: "2010 - 2016",
    cargo: "Director de contenidos",
    ubicacion: "Santiago",
    puntos: [
      "Coordinación de pauta y creación de contenido escrito y audiovisual para medios de comunicación digitales enfocados al área de tecnología y hardware (FayerWayer, CHW y Wayerless).",
      "Revisión y soporte de equipos informáticos para benchmarks y contenidos digitales.",
      "Redacción de contenido por encargo para Diario La Tercera, sección tecnología.",
      "Encargado de benchmarks y reviews de equipos por encargo para NetNow S.A. (Acer Chile).",
    ],
  },
];

const EDUCACION: EducacionItem[] = [
  {
    id: "edu-1",
    institucion: "DUOC UC, Sede Viña del Mar",
    periodo: "2026 - 2028 (en curso)",
    carrera: "Analista Programador",
    puntos: [
      "Manejo de lenguajes de programación Java y Python.",
      "Dominio de plataformas Linux, Amazon AWS y Oracle SQL.",
      "Certificación Artificial Intelligence Professional Certificate (CAIPC).",
      "En proceso de obtención de certificación Red Hat Certified System Administrator (RHCSA).",
    ],
  },
  {
    id: "edu-2",
    institucion: "Pontificia Universidad Católica de Valparaíso",
    periodo: "2008 - 2011 (4to año, incompleto)",
    carrera: "Periodismo y Licenciatura en Comunicaciones",
  },
];

const OTRAS_HABILIDADES = [
  "Inglés oral y escrito nivel C1 Advanced (Fluidez profesional oral y escrita).",
  "Excelente comunicación efectiva y empatía para la atención de usuarios y el trabajo colaborativo, con sólida capacidad de resolución de problemas, manejo de objeciones y capacidad de autogestión en entornos de alta exigencia con ritmo dinámico.",
] as const;

export default function InicioPage() {
  const cvPublicUrl = getCvPublicUrl();

  return (
    /* mantener min-h-[var(--effective-vh)] y pt-px en el CV: el hero llena el 100% efectivo y el CV queda oculto justo 1px bajo el pliegue */
    <div>
      <section
        data-home-hero="true"
        aria-labelledby="landing-nombre"
        className="relative flex min-h-[var(--effective-vh)] flex-col pt-2 pb-14"
      >
        {/* Mitad superior exacta del hero: su borde inferior marca el punto fijo al 50% del hero */}
        <div
          data-home-hero-half="true"
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-1/2 w-px select-none opacity-0"
        />
        {/* Bloque superior izquierdo:
            Juan Pablo Oyanedel (Roman) y Analista Programador (Heavy) */}
        <div className="max-w-xs shrink-0 space-y-0.5">
          <h1
            id="landing-nombre"
            className="font-roman text-sm sm:text-base"
          >
            Juan Pablo Oyanedel
          </h1>
          <p className="font-heavy text-sm sm:text-base">
            Analista Programador
          </p>
        </div>

        {/* Manifiesto alineado a la izquierda ocupando todo el ancho del contenedor unificado (referencia editorial) */}
        <div className="flex flex-1 items-center py-10">
          <div className="w-full space-y-8 text-left">
            <p className="font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]">
              Exploración y desarrollo de software, arquitectura de sistemas y
              construcción de soluciones digitales donde la precisión técnica
              converge con la claridad estructural.
            </p>
            <p className="font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]">
              El análisis sistemático, combinado con métodos de programación
              contemporáneos, permite diseñar flujos inteligibles, interfaces
              singulares y estructuras de datos coherentes, pensadas desde la
              esencialidad y el rigor compositivo visual.
            </p>
          </div>
        </div>
      </section>

      {/* Contenido de CV ubicado justo 1px debajo del pliegue inicial */}
      <div className="space-y-16 pt-px pb-12">
        {/* Experiencia Laboral */}
        <section aria-labelledby="experiencia-titulo" className="space-y-6">
          <h2
            id="experiencia-titulo"
            className="border-b border-current pb-3 font-heavy text-sm sm:text-base"
          >
            Experiencia laboral
          </h2>

          <div className="space-y-8">
            {EXPERIENCIA_LABORAL.map((item) => (
              <article key={item.id} className="flex w-full flex-col gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-heavy text-sm sm:text-base">
                      {item.organizacion}
                    </h3>
                    <span className="font-heavy text-sm sm:text-base">
                      {item.periodo}
                    </span>
                  </div>
                  <p className="font-roman text-sm italic sm:text-base">
                    {item.cargo}
                  </p>
                  <p className="font-roman text-sm italic sm:text-base">
                    {item.ubicacion}
                  </p>
                </div>

                <ul className="space-y-0.5 font-roman text-sm sm:text-base">
                  {item.puntos.map((punto) => (
                    <li key={punto} className="flex items-start gap-2">
                      <span className="shrink-0 select-none" aria-hidden="true">
                        —
                      </span>
                      <span className="flex-1">{punto}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Educación */}
        <section
          aria-labelledby="educacion-titulo"
          className="deferred-section space-y-6"
        >
          <h2
            id="educacion-titulo"
            className="border-b border-current pb-3 font-heavy text-sm sm:text-base"
          >
            Educación
          </h2>

          <div className="space-y-8">
            {EDUCACION.map((item) => (
              <article key={item.id} className="flex w-full flex-col gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-heavy text-sm sm:text-base">
                      {item.institucion}
                    </h3>
                    <span className="font-heavy text-sm sm:text-base">
                      {item.periodo}
                    </span>
                  </div>
                  <p className="font-roman text-sm italic sm:text-base">
                    {item.carrera}
                  </p>
                </div>

                {item.puntos && item.puntos.length > 0 && (
                  <ul className="space-y-0.5 font-roman text-sm sm:text-base">
                    {item.puntos.map((punto) => (
                      <li key={punto} className="flex items-start gap-2">
                        <span
                          className="shrink-0 select-none"
                          aria-hidden="true"
                        >
                          —
                        </span>
                        <span className="flex-1">{punto}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Otras Habilidades */}
        <section
          aria-labelledby="habilidades-titulo"
          className="deferred-section space-y-6"
        >
          <h2
            id="habilidades-titulo"
            className="border-b border-current pb-3 font-heavy text-sm sm:text-base"
          >
            Otras habilidades
          </h2>

          <ul className="space-y-0.5 font-roman text-sm sm:text-base">
            {OTRAS_HABILIDADES.map((habilidad) => (
              <li key={habilidad} className="flex items-start gap-2">
                <span className="shrink-0 select-none" aria-hidden="true">
                  —
                </span>
                <span className="flex-1">{habilidad}</span>
              </li>
            ))}
          </ul>

          <div className="pt-6">
            <a
              href={cvPublicUrl}
              target="_blank"
              rel="noopener noreferrer"
              download="CV_JuanPabloOyanedel.pdf"
              className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
            >
              Descargar CV en PDF &gt;
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
