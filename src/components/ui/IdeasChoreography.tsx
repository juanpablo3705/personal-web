"use client";

import { useEffect, useRef } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";
import { PageMiniHero } from "@/components/ui/PageMiniHero";

/**
 * Opacidad de los tintes hyperpop sobre el blanco oficial del sitio (#fbfbf9).
 * Ajustable en un solo punto (0.5 = 50%).
 */
const IDEAS_COLOR_OPACITY = 0.5;

const PAPER_RGB: readonly [number, number, number] = [0xfb, 0xfb, 0xf9];

type HueFamily = "pink" | "cyan" | "violet" | "green" | "warm";

type HyperpopColor = {
  family: HueFamily;
  hex: string;
};

/**
 * Pozo de colores hyperpop / iridiscentes extraídos de las referencias visuales,
 * agrupados por familia cromática para garantizar cambios bien diferenciados
 * entre hitos consecutivos del scroll.
 */
const HYPERPOP_COLOR_POOL: readonly HyperpopColor[] = [
  { family: "pink", hex: "#FF7AE5" }, // Orchid Magenta
  { family: "pink", hex: "#FF8BC6" }, // Bubblegum Rose
  { family: "pink", hex: "#FF92A8" }, // Electric Coral Pink
  { family: "cyan", hex: "#7CE8F8" }, // Glacier Cyan
  { family: "cyan", hex: "#8FC7FF" }, // Periwinkle Sky
  { family: "cyan", hex: "#85ECD9" }, // Pearlescent Aqua
  { family: "violet", hex: "#C299FF" }, // Digital Lilac
  { family: "violet", hex: "#DC9EFF" }, // Prism Lavender
  { family: "green", hex: "#B9F97C" }, // Acid Lime
  { family: "green", hex: "#84F4C0" }, // Mint Soda
  { family: "warm", hex: "#FFE268" }, // Sunlit Lemon
  { family: "warm", hex: "#FFAE78" }, // Chrome Apricot
];

const HUE_FAMILIES: readonly HueFamily[] = [
  "pink",
  "cyan",
  "violet",
  "green",
  "warm",
];

function blendHexOverPaper(hex: string, opacity: number): string {
  const numeric = Number.parseInt(hex.slice(1), 16);
  const r = (numeric >> 16) & 255;
  const g = (numeric >> 8) & 255;
  const b = numeric & 255;

  const mix = (channel: number, base: number) =>
    Math.round(channel * opacity + base * (1 - opacity))
      .toString(16)
      .padStart(2, "0");

  return `#${mix(r, PAPER_RGB[0])}${mix(g, PAPER_RGB[1])}${mix(b, PAPER_RGB[2])}`;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Paleta de 3 colores (bloque Bandcamp + texto, bloque SoundCloud unificado + textos
 * y bloque Instagram + texto) fija durante toda la carga actual de la página ("sesión").
 * Se renueva aleatoriamente al recargar la página o al entrar otro visitante.
 */
let sessionIdeasPalette: readonly [string, string, string] | null = null;

function getSessionIdeasPalette(): readonly [string, string, string] {
  if (sessionIdeasPalette) {
    return sessionIdeasPalette;
  }

  const chosenFamilies = shuffleArray(HUE_FAMILIES).slice(0, 3);
  const pickedColors = chosenFamilies.map((family) => {
    const candidates = HYPERPOP_COLOR_POOL.filter((c) => c.family === family);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    return blendHexOverPaper(chosen.hex, IDEAS_COLOR_OPACITY);
  });

  sessionIdeasPalette = [pickedColors[0], pickedColors[1], pickedColors[2]];

  return sessionIdeasPalette;
}

export function IdeasChoreography() {
  const { setCustomBg } = usePublicShell();

  const bandcampBlockRef = useRef<HTMLElement | null>(null);
  const soundcloudBlockRef = useRef<HTMLDivElement | null>(null);
  const instagramBlockRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const palette = getSessionIdeasPalette();
    const rawBlocks = [
      bandcampBlockRef.current, // Bloque 1: Bandcamp + texto lateral
      soundcloudBlockRef.current, // Bloque 2: Dos SoundCloud + textos laterales
      instagramBlockRef.current, // Bloque 3: Instagram + texto superior
    ];

    if (rawBlocks.some((node) => !node)) {
      return;
    }

    const blocks = rawBlocks as HTMLElement[];

    const getNavBottom = () => {
      const header = document.querySelector<HTMLElement>(
        'header[data-site-navbar="true"]'
      );
      return header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    };

    const measureCenters = () => {
      const navBottom = getNavBottom();
      const effectiveHeight = Math.max(0, window.innerHeight - navBottom);
      // Bloque 1 (Bandcamp): al salir del hero (80% efectivo) hacia el primer bloque,
      // dispara su color en cuanto el borde superior del Bloque 1 cruza el 65% efectivo,
      // garantizando el cambio de color durante el primer scroll en cualquier monitor o móvil.
      const heroExitTriggerY = navBottom + effectiveHeight * 0.65;
      // Bloques 2 y 3 (SoundCloud e Instagram): umbrales simétricos con 10% de anticipación
      // al centro efectivo (50%): 60% efectivo al bajar, 40% efectivo al subir.
      const downTriggerY = navBottom + effectiveHeight * 0.6;
      const upTriggerY = navBottom + effectiveHeight * 0.4;
      const rects = blocks.map((el) => el.getBoundingClientRect());
      const centers = rects.map((r) => r.top + r.height / 2);
      const firstBlockTop = rects[0].top;
      return {
        heroExitTriggerY,
        downTriggerY,
        upTriggerY,
        centers,
        firstBlockTop,
      };
    };

    // Estado inicial: blanco oficial en scrollY=0; si el navegador restauró scroll a mitad
    // de página, sincroniza de inmediato el bloque activo.
    let currentStage = 0;
    const initialScrollY = window.scrollY;
    if (initialScrollY > 4) {
      const { heroExitTriggerY, downTriggerY, centers, firstBlockTop } =
        measureCenters();
      if (firstBlockTop <= heroExitTriggerY) {
        currentStage = 1;
      }
      for (let i = 1; i < blocks.length; i++) {
        if (centers[i] <= downTriggerY) {
          currentStage = i + 1;
        }
      }
    }
    setCustomBg(currentStage === 0 ? null : palette[currentStage - 1]);

    let prevScrollY = initialScrollY;
    let rafId: number | null = null;

    const evaluate = () => {
      rafId = null;

      const scrollY = window.scrollY;
      const isAtTop = scrollY <= 4;
      const scrollingDown = scrollY > prevScrollY;
      const scrollingUp = scrollY < prevScrollY;

      const {
        heroExitTriggerY,
        downTriggerY,
        upTriggerY,
        centers,
        firstBlockTop,
      } = measureCenters();
      let nextStage = currentStage;

      if (isAtTop) {
        nextStage = 0;
      } else if (scrollingDown) {
        // Bloque 1 (Bandcamp): dispara el primer color apenas se abandona el hero
        // hacia el primer bloque (independiente del alto de pantalla o del iframe).
        if (firstBlockTop <= heroExitTriggerY && nextStage < 1) {
          nextStage = 1;
        }

        // Bloques 2 y 3 (SoundCloud e Instagram): mantienen la regla de su centro vertical
        // al cruzar el 60% efectivo (anticipando los 500ms hacia el 50%).
        for (let i = 1; i < blocks.length; i++) {
          const stage = i + 1;
          if (centers[i] <= downTriggerY && stage > nextStage) {
            nextStage = stage;
          }
        }
      } else if (scrollingUp) {
        // Al subir: al regresar por los bloques 2 y 1, cada cambio se gatilla al alcanzar
        // el 40% efectivo desde arriba (simétrico al 60% al bajar).
        for (let i = blocks.length - 2; i >= 0; i--) {
          const stage = i + 1;
          if (centers[i] >= upTriggerY && stage < nextStage) {
            nextStage = stage;
          }
        }

        // Al seguir subiendo desde el Bloque 1 hacia el hero blanco (80% efectivo),
        // regresa al blanco oficial cuando el borde superior del Bloque 1 cruza el 40% efectivo.
        if (nextStage <= 1 && firstBlockTop >= upTriggerY) {
          nextStage = 0;
        }
      }

      prevScrollY = scrollY;

      if (nextStage !== currentStage) {
        currentStage = nextStage;
        setCustomBg(nextStage === 0 ? null : palette[nextStage - 1]);
      }
    };

    const scheduleEvaluate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(evaluate);
      }
    };

    window.addEventListener("scroll", scheduleEvaluate, { passive: true });
    window.addEventListener("resize", scheduleEvaluate, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleEvaluate);
      window.removeEventListener("resize", scheduleEvaluate);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      setCustomBg(null);
    };
  }, [setCustomBg]);

  return (
    <article
      aria-labelledby="ideas-intro"
      className="w-full pb-[max(4rem,calc(var(--effective-vh)*0.5-15rem))] font-roman text-sm leading-relaxed sm:text-base"
    >
      {/* Hero editorial del 80% efectivo de pantalla con frase oficial */}
      <PageMiniHero id="ideas-intro">
        Otras ideas lejanas al desarrollo de software, como por ejemplo,
      </PageMiniHero>

      <div className="w-full">
        {/* Bloque 1: Bandcamp (derecha) + texto escalonado centrado verticalmente a la izquierda */}
        <section
          ref={bandcampBlockRef}
          aria-label="Álbum malas decisiones en Bandcamp"
          className="grid grid-cols-1 items-center gap-y-14 md:grid-cols-[minmax(0,1fr)_350px] md:gap-x-12 lg:gap-x-20"
        >
          <p className="md:pr-4">
            <span className="block">un montón de</span>
            <span className="mt-10 block pl-[32%] sm:mt-12 sm:pl-[44%] md:pl-[42%]">
              canciones tristes
            </span>
            <span className="mt-16 block pl-[14%] sm:mt-[4.5rem] sm:pl-[22%] md:pl-[20%]">
              que me hacen sentir mejor.
            </span>
          </p>

          <div className="mx-auto w-full max-w-[350px] md:mx-0 md:justify-self-end">
            <iframe
              title="Malas decisiones de Juan Pablo Díaz en Bandcamp"
              src="https://bandcamp.com/EmbeddedPlayer/album=75179538/size=large/bgcol=ffffff/linkcol=333333/transparent=true/"
              width={350}
              height={687}
              className="block w-full border-0 bg-transparent"
              style={{ height: "687px" }}
            />
          </div>
        </section>

        {/* Bloque 2: Dos reproductores de SoundCloud y sus textos unificados como un solo bloque */}
        <div
          ref={soundcloudBlockRef}
          className="mt-36 space-y-28 sm:mt-48 sm:space-y-40"
        >
          {/* SoundCloud #1: en móvil el texto antecede al reproductor; en desktop SoundCloud queda a la izquierda y texto a la derecha */}
          <section
            aria-label="Pista 7 en SoundCloud"
            className="grid grid-cols-1 items-center gap-y-12 md:grid-cols-12 md:gap-x-12 lg:gap-x-16"
          >
            <p className="space-y-8 sm:space-y-10 md:order-2 md:col-span-6">
              <span className="block pr-[4ch] text-right md:pr-[6ch]">
                Música de fondo
              </span>
              <span className="block pl-2 sm:pl-6">
                para momentos muy específicos
              </span>
            </p>

            <div className="min-w-0 md:order-1 md:col-span-6">
              <iframe
                title="7 de Juan Pablo Díaz en SoundCloud"
                src="https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/soundcloud%253Atracks%253A2324696579&color=%232c3433&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true"
                height={166}
                loading="lazy"
                allow="autoplay; encrypted-media"
                className="block w-full overflow-hidden border-0"
                style={{ height: "166px" }}
              />
              <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs opacity-65">
                <a
                  href="https://soundcloud.com/juanpabloxdiaz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hyper-link font-roman"
                >
                  Juan Pablo Díaz
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://soundcloud.com/juanpabloxdiaz/7a1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hyper-link font-roman"
                >
                  7
                </a>
              </p>
            </div>
          </section>

          {/* SoundCloud #2: texto a la izquierda + SoundCloud a la derecha */}
          <section
            aria-label="Pista 11 en SoundCloud"
            className="grid grid-cols-1 items-center gap-y-12 md:grid-cols-12 md:gap-x-12 lg:gap-x-16"
          >
            <p className="space-y-8 sm:space-y-10 md:col-span-6">
              <span className="block pl-[4ch] md:pl-[6ch]">
                y una canción pegada
              </span>
              <span className="block text-right">
                que se cae de cara al final.
              </span>
            </p>

            <div className="min-w-0 md:col-span-6">
              <iframe
                title="11 de Juan Pablo Díaz en SoundCloud"
                src="https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/soundcloud%253Atracks%253A2324702429&color=%232c3433&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true"
                height={166}
                loading="lazy"
                allow="autoplay; encrypted-media"
                className="block w-full overflow-hidden border-0"
                style={{ height: "166px" }}
              />
              <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs opacity-65">
                <a
                  href="https://soundcloud.com/juanpabloxdiaz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hyper-link font-roman"
                >
                  Juan Pablo Díaz
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://soundcloud.com/juanpabloxdiaz/11a1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hyper-link font-roman"
                >
                  11
                </a>
              </p>
            </div>
          </section>
        </div>

        {/* Bloque 3: Cierre centrado + Instagram embed centrado */}
        <section
          ref={instagramBlockRef}
          aria-label="Colección en Instagram perrosatrapados"
          className="mt-36 flex flex-col items-center space-y-14 sm:mt-48 sm:space-y-20"
        >
          <p className="text-center">
            También colecciono fotos de perros atrapados en la segunda
            dimensión...
          </p>

          <div className="w-full max-w-[400px]">
            <iframe
              title="Perfil de Instagram @perrosatrapados"
              src="https://www.instagram.com/perrosatrapados/embed/"
              width={400}
              height={480}
              loading="lazy"
              className="block w-full overflow-hidden border-0 bg-transparent"
              style={{ height: "480px" }}
            />
          </div>
        </section>
      </div>
    </article>
  );
}
