"use client";

import { useActionState } from "react";
import { loginAction, type AuthActionState } from "@/lib/actions/auth";

const initialState: AuthActionState = {
  error: null,
};

const UNDERLINE_FIELD_CLASS =
  "underline-field scroll-mt-24 min-h-12 w-full border-0 border-b border-current bg-transparent px-0 py-2.5 font-roman text-base placeholder:opacity-40 disabled:cursor-not-allowed disabled:opacity-50";

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  return (
    <div className="space-y-8">
      {state?.error && (
        <p
          role="alert"
          aria-live="polite"
          className="font-roman text-sm sm:text-base"
        >
          <span className="font-heavy">Error:</span> {state.error}
        </p>
      )}

      <form
        action={formAction}
        aria-labelledby="login-heading"
        className="space-y-8"
      >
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
            autoComplete="username"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="tu-correo@ejemplo.com"
            disabled={isPending}
            className={UNDERLINE_FIELD_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="password"
            className="block font-roman text-sm sm:text-base"
          >
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            enterKeyHint="done"
            placeholder="••••••••"
            disabled={isPending}
            className={UNDERLINE_FIELD_CLASS}
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending}
            className="hyper-link cursor-pointer font-heavy text-sm tracking-wide disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
          >
            {isPending ? "Iniciando sesión... >" : "Iniciar sesión >"}
          </button>
        </div>
      </form>
    </div>
  );
}
