"use client";

import { useActionState } from "react";
import {
  sendContactEmailAction,
  type ContactoActionState,
} from "@/lib/actions/contacto";

const initialState: ContactoActionState = {
  success: false,
  message: null,
  error: null,
};

const UNDERLINE_FIELD_CLASS =
  "underline-field min-h-12 w-full border-0 border-b border-current bg-transparent px-0 py-2.5 font-roman text-base placeholder:opacity-40 disabled:cursor-not-allowed disabled:opacity-50";

export function ContactoForm() {
  const [state, formAction, isPending] = useActionState(
    sendContactEmailAction,
    initialState
  );

  return (
    <div
      role="region"
      aria-label="Formulario para enviar mensaje"
      className="md:col-span-8"
    >
      {state.success && state.message && (
        <div
          role="status"
          aria-live="polite"
          className="mb-10 space-y-1 text-sm sm:text-base"
        >
          <p className="font-heavy text-sm sm:text-base">
            ¡Correo enviado con éxito!
          </p>
          <p className="font-roman text-sm italic opacity-75 sm:text-base">
            {state.message}
          </p>
        </div>
      )}

      {state.error && (
        <p
          role="alert"
          aria-live="polite"
          className="mb-10 font-roman text-sm sm:text-base"
        >
          <span className="font-heavy">Error:</span> {state.error}
        </p>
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
  );
}
