"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePublicShell } from "@/components/layout/PublicShell";
import {
  attachStepScrollChoreography,
  getNavbarHeight,
} from "@/lib/scroll-choreography";

type PageMiniHeroProps = {
  id?: string;
  children: ReactNode;
  /**
   * Cuando está activo (ej. en /contacto), si todo el bloque de contenido
   * (`[data-mini-hero-content="true"]`) cabe dentro del espacio efectivo bajo el menú,
   * el primer scroll lo centra ópticamente en la pantalla y ajusta el padding inferior
   * para que no exista scroll sobrante; si no cabe, degrada automáticamente al anclaje
   * estándar con 24px de margen y scroll libre interior.
   */
  centerContentWhenFits?: boolean;
};

const CONTENT_TOP_BREATHING_PX = 24;
const OPTICAL_NAV_COMPENSATION_PX = 12;
const FALLBACK_BOTTOM_PADDING_PX = 80;

export function PageMiniHero({
  id,
  children,
  centerContentWhenFits = false,
}: PageMiniHeroProps) {
  const { isModalOpen } = usePublicShell();
  const heroRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const isModalOpenRef = useRef(isModalOpen);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) {
      return;
    }

    const parentSection = heroEl.parentElement;
    const contentEl = centerContentWhenFits
      ? (parentSection?.querySelector<HTMLElement>(
          '[data-mini-hero-content="true"]'
        ) ?? null)
      : null;

    let appliedPaddingBottomPx: number | null = null;

    const applyParentPaddingBottom = (nextPx: number) => {
      if (!parentSection || appliedPaddingBottomPx === nextPx) {
        return;
      }
      appliedPaddingBottomPx = nextPx;
      parentSection.style.paddingBottom = `${nextPx}px`;
    };

    const cleanupController = attachStepScrollChoreography({
      isDisabled: () => isModalOpenRef.current,
      observeElements: [heroEl, contentEl],
      onHeroZeroStateChange: (atHeroZero) => {
        if (!parentSection) return;
        if (atHeroZero) {
          parentSection.dataset.atHeroStep = "true";
        } else {
          delete parentSection.dataset.atHeroStep;
        }
      },
      measureLayout: () => {
        const navHeight = getNavbarHeight();
        const effectiveHeight = Math.max(0, window.innerHeight - navHeight);
        const scrollY = window.scrollY;
        const heroRect = heroEl.getBoundingClientRect();

        let rawContentY = Math.max(
          0,
          Math.round(
            heroRect.bottom + scrollY - navHeight - CONTENT_TOP_BREATHING_PX
          )
        );

        if (centerContentWhenFits && parentSection && contentEl) {
          const contentRect = contentEl.getBoundingClientRect();
          const contentHeight = contentRect.height;
          const fitsInEffectiveViewport =
            contentHeight + CONTENT_TOP_BREATHING_PX * 2 <= effectiveHeight;

          if (fitsInEffectiveViewport) {
            const idealTopSpace = Math.max(
              CONTENT_TOP_BREATHING_PX,
              Math.round(
                (effectiveHeight - contentHeight) / 2 -
                  OPTICAL_NAV_COMPENSATION_PX
              )
            );
            const contentDocTop = contentRect.top + scrollY;
            const centeredTargetY = Math.max(
              0,
              Math.round(contentDocTop - navHeight - idealTopSpace)
            );
            const headingEl = headingRef.current;
            const minScrollToHideHeroText = headingEl
              ? Math.max(
                  0,
                  Math.ceil(
                    headingEl.getBoundingClientRect().bottom +
                      scrollY -
                      navHeight
                  )
                )
              : 0;

            rawContentY = Math.max(centeredTargetY, minScrollToHideHeroText);

            const actualTopSpace = Math.max(
              CONTENT_TOP_BREATHING_PX,
              Math.round(contentDocTop - navHeight - rawContentY)
            );
            const bottomSpace = Math.max(
              CONTENT_TOP_BREATHING_PX,
              Math.round(effectiveHeight - contentHeight - actualTopSpace)
            );
            applyParentPaddingBottom(bottomSpace);
          } else {
            applyParentPaddingBottom(FALLBACK_BOTTOM_PADDING_PX);
          }
        }

        const maxScrollY = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const contentY = Math.min(rawContentY, maxScrollY);
        const enabled = contentY >= 40;

        return {
          steps: [0, contentY],
          enabled,
          extra: undefined,
        };
      },
    });

    return () => {
      cleanupController();
      if (parentSection) {
        delete parentSection.dataset.atHeroStep;
        if (centerContentWhenFits) {
          parentSection.style.removeProperty("padding-bottom");
        }
      }
    };
  }, [centerContentWhenFits]);

  return (
    <header
      ref={heroRef}
      className="flex min-h-[max(16rem,calc(var(--effective-vh)*0.8))] w-full items-center justify-center pt-4 pb-8 text-center sm:pb-10"
    >
      <h1
        ref={headingRef}
        id={id}
        className="hero-text-trim max-w-4xl text-balance font-roman text-2xl leading-[1.32] sm:text-3xl lg:text-[2.1rem]"
      >
        {children}
      </h1>
    </header>
  );
}
