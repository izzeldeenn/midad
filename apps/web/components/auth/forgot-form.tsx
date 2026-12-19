"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Mail, MailCheck, ArrowLeft, ArrowRight } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
} from "@midad/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { forgotPasswordAction } from "@/modules/auth/actions";

export function ForgotPasswordForm({
  locale,
  dict,
}: {
  locale: string;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(
    forgotPasswordAction,
    initialFormState,
  );
  const t = dict.auth.forgot;
  const isRtl = locale === "ar";
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  if (state.status === "success") {
    return (
      <Card className="border-[var(--success-border)]">
        <CardHeader className="items-start">
          <span className="mb-2 inline-flex size-12 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
            <MailCheck className="size-6" aria-hidden="true" />
          </span>
          <CardTitle>{t.sentTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.sentBody}
          </p>
          <Link
            href={`/${locale}/login`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] underline-offset-4 hover:underline"
          >
            <BackIcon className="size-4" aria-hidden="true" />
            {t.backToLogin}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Field label={t.email} htmlFor="forgot-email">
        <Input
          id="forgot-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          dir="ltr"
          className="text-start"
          required
          placeholder={dict.auth.login.emailPlaceholder}
        />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        <Mail className="size-4" aria-hidden="true" />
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
