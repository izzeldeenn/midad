"use client";

import { useActionState } from "react";
import Link from "next/link";
import { KeyRound, ArrowLeft, ArrowRight } from "lucide-react";
import { Alert, Button, Field, Input } from "@midad/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { resetPasswordAction } from "@/modules/auth/actions";

export function ResetPasswordForm({
  locale,
  dict,
}: {
  locale: string;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(
    resetPasswordAction,
    initialFormState,
  );
  const t = dict.auth.reset;
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  return (
    <form action={formAction} noValidate className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Field
        label={t.password}
        htmlFor="reset-password"
        hint={dict.auth.register.passwordHint}
      >
        <Input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
        />
      </Field>
      <Field label={t.confirmPassword} htmlFor="reset-confirm">
        <Input
          id="reset-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
        />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        <KeyRound className="size-4" aria-hidden="true" />
        {pending ? dict.common.sending : t.submit}
      </Button>
      <div className="text-center">
        <Link
          href={`/${locale}/login`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] underline-offset-4 hover:underline"
        >
          <BackIcon className="size-4" aria-hidden="true" />
          {t.backToLogin}
        </Link>
      </div>
    </form>
  );
}
