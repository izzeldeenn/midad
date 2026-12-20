"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { Alert, Button, Field, Input } from "@midad/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { loginAction } from "@/modules/auth/actions";
import { OAuthProviderButton } from "@/components/auth/oauth-provider-button";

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
    <div className="space-y-5">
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
      </form>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-[var(--border)]" />
        <span className="text-xs text-[var(--muted-foreground)]">
          {t.orContinue}
        </span>
        <span className="h-px flex-1 bg-[var(--border)]" />
      </div>

      <div className="space-y-3">
        <OAuthProviderButton
          provider="google"
          locale={locale}
          nextPath={nextPath ?? `/${locale}`}
          label={t.continueWithGoogle}
        />
        <OAuthProviderButton
          provider="x"
          locale={locale}
          nextPath={nextPath ?? `/${locale}`}
          label={t.continueWithX}
        />
        <OAuthProviderButton
          provider="facebook"
          locale={locale}
          nextPath={nextPath ?? `/${locale}`}
          label={t.continueWithFacebook}
        />
      </div>

      <p className="text-center text-sm text-[var(--muted-foreground)]">
        {t.noAccount}{" "}
        <Link
          href={`/${locale}/register`}
          className="font-semibold text-[var(--primary)] underline-offset-4 hover:underline"
        >
          {t.createAccount}
        </Link>
      </p>
    </div>
  );
}
