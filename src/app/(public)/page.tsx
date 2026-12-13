import { HomeHeroChoreography } from "@/components/ui/HomeHeroChoreography";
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
    <div>
      <HomeHeroChoreography />

      {/* Momento 3: CV en grilla editorial suiza 4/8 (hermana directa de /contacto),
          anclado limpiamente bajo el menú sticky en el segundo scroll y con scroll libre interior */}
      <div
        data-home-cv="true"
        className="divide-y divide-current/15 pt-8 pb-12 sm:pt-10"
      >
        {/* Experiencia Laboral */}
        <section
          aria-labelledby="experiencia-titulo"
          className="grid w-full grid-cols-1 items-start gap-y-8 pb-12 md:grid-cols-12 md:gap-x-12 md:pb-16 lg:gap-x-20"
        >
          <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
            <h2
              id="experiencia-titulo"
              className="font-heavy text-sm sm:text-base"
            >
              Experiencia laboral
            </h2>
          </div>

          <div className="divide-y divide-current/15 md:col-span-8">
            {EXPERIENCIA_LABORAL.map((item) => (
              <article
                key={item.id}
                className="py-8 first:pt-0 last:pb-0"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="font-heavy text-sm sm:text-base">
                      {item.organizacion}
                    </h3>
                    <span className="shrink-0 font-roman text-sm tabular-nums opacity-70 sm:text-base">
                      {item.periodo}
                    </span>
                  </div>
                  <p className="font-roman text-sm italic opacity-80 sm:text-base">
                    {item.cargo} · {item.ubicacion}
                  </p>
                </div>

                <ul className="mt-4 space-y-2 font-roman text-sm leading-relaxed sm:text-base">
                  {item.puntos.map((punto) => (
                    <li key={punto} className="flex items-start gap-2.5">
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
          className="grid w-full grid-cols-1 items-start gap-y-8 py-12 md:grid-cols-12 md:gap-x-12 md:py-16 lg:gap-x-20"
        >
          <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
            <h2
              id="educacion-titulo"
              className="font-heavy text-sm sm:text-base"
            >
              Educación
            </h2>
          </div>

          <div className="divide-y divide-current/15 md:col-span-8">
            {EDUCACION.map((item) => (
              <article
                key={item.id}
                className="py-8 first:pt-0 last:pb-0"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="font-heavy text-sm sm:text-base">
                      {item.institucion}
                    </h3>
                    <span className="shrink-0 font-roman text-sm tabular-nums opacity-70 sm:text-base">
                      {item.periodo}
                    </span>
                  </div>
                  <p className="font-roman text-sm italic opacity-80 sm:text-base">
                    {item.carrera}
                  </p>
                </div>

                {item.puntos && item.puntos.length > 0 && (
                  <ul className="mt-4 space-y-2 font-roman text-sm leading-relaxed sm:text-base">
                    {item.puntos.map((punto) => (
                      <li key={punto} className="flex items-start gap-2.5">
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
          className="grid w-full grid-cols-1 items-start gap-y-8 py-12 md:grid-cols-12 md:gap-x-12 md:py-16 lg:gap-x-20"
        >
          <div className="md:sticky md:top-[calc(var(--nav-height)+2rem)] md:col-span-4">
            <h2
              id="habilidades-titulo"
              className="font-heavy text-sm sm:text-base"
            >
              Otras habilidades
            </h2>
          </div>

          <ul className="space-y-3 font-roman text-sm leading-relaxed sm:text-base md:col-span-8">
            {OTRAS_HABILIDADES.map((habilidad) => (
              <li key={habilidad} className="flex items-start gap-2.5">
                <span className="shrink-0 select-none" aria-hidden="true">
                  —
                </span>
                <span className="flex-1">{habilidad}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Descarga directa de CV alineada al mismo eje izquierdo que /contacto */}
        <div className="pt-10 md:pt-12">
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
      </div>
    </div>
  );
}
