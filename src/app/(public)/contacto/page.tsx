"use client";

import { useActionState } from "react";
import { PageMiniHero } from "@/components/ui/PageMiniHero";
import {
  sendContactEmailAction,
  type ContactoActionState,
} from "@/lib/actions/contacto";
import { getCvPublicUrl } from "@/lib/cv";

const initialState: ContactoActionState = {
  success: false,
  message: null,
  error: null,
};

const UNDERLINE_FIELD_CLASS =
  "underline-field min-h-12 w-full border-0 border-b border-current bg-transparent px-0 py-2.5 font-roman text-base placeholder:opacity-40 disabled:cursor-not-allowed disabled:opacity-50";

export default function ContactoPage() {
  const [state, formAction, isPending] = useActionState(
    sendContactEmailAction,
    initialState
  );
  const cvPublicUrl = getCvPublicUrl();

  return (
    <section aria-labelledby="contacto-hero" className="-mb-20 pb-20">
      <PageMiniHero id="contacto-hero" centerContentWhenFits>
        Espacio abierto para conversaciones, proyectos y colaboraciones.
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
          <a
            href="mailto:juanpablo3705@gmail.com"
            className="hyper-link font-heavy text-sm tracking-wide sm:text-base"
          >
            Correo electrónico &gt;
          </a>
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

        {/* Columna derecha: formulario con campos de línea inferior */}
        <div
          aria-label="Formulario para enviar mensaje"
          className="md:col-span-8"
        >
          {state.success && state.message && (
            <div
              role="status"
              aria-live="polite"
              className="mb-8 border-b border-current pb-4 text-sm sm:text-base"
            >
              <p className="font-heavy text-sm sm:text-base">
                ¡Correo enviado con éxito!
              </p>
              <p className="mt-1 font-roman text-sm sm:text-base">
                {state.message}
              </p>
            </div>
          )}

          {state.error && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-8 border-b border-current pb-4 font-roman text-sm sm:text-base"
            >
              {state.error}
            </div>
          )}

          <form action={formAction} className="space-y-8" noValidate>
            {/* Campo Honeypot invisible contra bots automatizados (sin captchas) */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">No completar este campo</label>
              <input
                id="website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            {/* Fila 1: Nombre y Correo electrónico */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="nombre"
                  className="block font-roman text-sm sm:text-base"
                >
                  Nombre
                </label>
                <input
                  id="nombre"
                  name="nombre"
                  type="text"
                  required
                  maxLength={120}
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder="Tu nombre completo"
                  defaultValue={state.values?.nombre ?? ""}
                  disabled={isPending}
                  aria-invalid={Boolean(state.fieldErrors?.nombre)}
                  aria-describedby={
                    state.fieldErrors?.nombre ? "nombre-error" : undefined
                  }
                  className={UNDERLINE_FIELD_CLASS}
                />
                {state.fieldErrors?.nombre && (
                  <p
                    id="nombre-error"
                    className="pt-1 font-roman text-sm sm:text-base"
                  >
                    {state.fieldErrors.nombre}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="email"
                  className="block font-roman text-sm sm:text-base"
                >
                  Correo electrónico
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder="tu-correo@ejemplo.com"
                  defaultValue={state.values?.email ?? ""}
                  disabled={isPending}
                  aria-invalid={Boolean(state.fieldErrors?.email)}
                  aria-describedby={
                    state.fieldErrors?.email ? "email-error" : undefined
                  }
                  className={UNDERLINE_FIELD_CLASS}
                />
                {state.fieldErrors?.email && (
                  <p
                    id="email-error"
                    className="pt-1 font-roman text-sm sm:text-base"
                  >
                    {state.fieldErrors.email}
                  </p>
                )}
              </div>
            </div>

            {/* Fila 2: Asunto */}
            <div className="space-y-1">
              <label
                htmlFor="asunto"
                className="block font-roman text-sm sm:text-base"
              >
                Asunto
              </label>
              <input
                id="asunto"
                name="asunto"
                type="text"
                required
                maxLength={180}
                autoComplete="off"
                enterKeyHint="next"
                placeholder="Motivo de tu mensaje"
                defaultValue={state.values?.asunto ?? ""}
                disabled={isPending}
                aria-invalid={Boolean(state.fieldErrors?.asunto)}
                aria-describedby={
                  state.fieldErrors?.asunto ? "asunto-error" : undefined
                }
                className={UNDERLINE_FIELD_CLASS}
              />
              {state.fieldErrors?.asunto && (
                <p
                  id="asunto-error"
                  className="pt-1 font-roman text-sm sm:text-base"
                >
                  {state.fieldErrors.asunto}
                </p>
              )}
            </div>

            {/* Fila 3: Mensaje */}
            <div className="space-y-1">
              <label
                htmlFor="mensaje"
                className="block font-roman text-sm sm:text-base"
              >
                Mensaje
              </label>
              <textarea
                id="mensaje"
                name="mensaje"
                rows={5}
                required
                maxLength={5000}
                placeholder="Escribe tu mensaje aquí..."
                defaultValue={state.values?.mensaje ?? ""}
                disabled={isPending}
                aria-invalid={Boolean(state.fieldErrors?.mensaje)}
                aria-describedby={
                  state.fieldErrors?.mensaje ? "mensaje-error" : undefined
                }
                className={`${UNDERLINE_FIELD_CLASS} resize-y`}
              />
              {state.fieldErrors?.mensaje && (
                <p
                  id="mensaje-error"
                  className="pt-1 font-roman text-sm sm:text-base"
                >
                  {state.fieldErrors.mensaje}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
              >
                {isPending ? "Enviando mensaje... >" : "Enviar mensaje >"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
