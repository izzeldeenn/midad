"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import {
  Alert,
  Button,
  Field,
  Input,
} from "@midad/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { loginAction } from "@/modules/auth/actions";

export function LoginForm({
  locale,
  dict,
  nextPath,
}: {
  locale: string;
  dict: Dictionary;
  nextPath?: string;
}) {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialFormState,
  );
  const t = dict.auth.login;

  return (
    <form action={formAction} noValidate className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}

      <Field label={t.email} htmlFor="login-email">
        <Input
          id="login-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          dir="ltr"
          required
          placeholder={t.emailPlaceholder}
          aria-invalid={state.status === "error"}
        />
      </Field>

      <Field label={t.password} htmlFor="login-password">
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder={t.passwordPlaceholder}
          aria-invalid={state.status === "error"}
        />
      </Field>

      <div className="flex items-center justify-end">
        <Link
          href={`/${locale}/forgot-password`}
          className="text-sm font-medium text-[var(--primary)] underline-offset-4 hover:underline"
        >
          {t.forgot}
        </Link>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        <LogIn className="size-4 rtl:rotate-180" aria-hidden="true" />
        {pending ? dict.common.sending : t.submit}
      </Button>

      <p className="text-center text-sm text-[var(--muted-foreground)]">
        {t.noAccount}{" "}
        <Link
          href={`/${locale}/register`}
          className="font-semibold text-[var(--primary)] underline-offset-4 hover:underline"
        >
          {t.createAccount}
        </Link>
      </p>
    </form>
  );
}
