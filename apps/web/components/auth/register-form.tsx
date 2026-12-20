"use client";

import { useActionState } from "react";
import Link from "next/link";
import { UserPlus, MailCheck } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  Input,
  Select,
} from "@midad/ui";
import { MEMBERSHIP_TYPES } from "@midad/shared";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { registerAction } from "@/modules/auth/actions";
import { OAuthProviderButton } from "@/components/auth/oauth-provider-button";

export function RegisterForm({
  locale,
  dict,
}: {
  locale: string;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(
    registerAction,
    initialFormState,
  );
  const t = dict.auth.register;

  if (state.status === "success") {
    return (
      <Card className="border-[var(--success-border)]">
        <CardHeader className="items-start">
          <span className="mb-2 inline-flex size-12 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
            <MailCheck className="size-6" aria-hidden="true" />
          </span>
          <CardTitle>{t.checkEmailTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.checkEmailBody}
          </p>
          <Link
            href={`/${locale}/login`}
            className="inline-flex text-sm font-semibold text-[var(--primary)] underline-offset-4 hover:underline"
          >
            {t.signIn}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <form action={formAction} noValidate className="space-y-5">
        <input type="hidden" name="locale" value={locale} />

        {state.status === "error" && state.message ? (
          <Alert variant="destructive">{state.message}</Alert>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.displayName} htmlFor="register-display-name">
            <Input
              id="register-display-name"
              name="displayName"
              autoComplete="name"
              required
              placeholder={t.displayNamePlaceholder}
            />
          </Field>

          <Field
            label={t.username}
            htmlFor="register-username"
            hint={t.usernameHint}
          >
            <Input
              id="register-username"
              name="username"
              dir="ltr"
              required
              autoComplete="username"
              className="text-start"
              placeholder="artist_name"
            />
          </Field>
        </div>

        <Field label={t.email} htmlFor="register-email">
          <Input
            id="register-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            dir="ltr"
            required
            className="text-start"
            placeholder={dict.auth.login.emailPlaceholder}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label={t.password}
            htmlFor="register-password"
            hint={t.passwordHint}
          >
            <Input
              id="register-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </Field>

          <Field label={t.membership} htmlFor="register-membership">
            <Select
              id="register-membership"
              name="membershipType"
              defaultValue="student"
              required
            >
              {MEMBERSHIP_TYPES.map((type) => (
                <option key={type} value={type}>
                  {dict.memberships[type].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/50 p-3.5 text-sm leading-relaxed">
          <Checkbox
            id="register-accept-terms"
            name="acceptTerms"
            value="on"
            required
            className="mt-1"
          />
          <label
            htmlFor="register-accept-terms"
            className="text-[var(--muted-foreground)]"
          >
            {t.acceptTermsPrefix}
            <Link
              href={`/${locale}/terms`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--primary)] underline underline-offset-4"
            >
              {t.acceptTermsTerms}
            </Link>
            {t.acceptTermsAnd}
            <Link
              href={`/${locale}/privacy`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--primary)] underline underline-offset-4"
            >
              {t.acceptTermsPrivacy}
            </Link>
            {t.acceptTermsSuffix}
          </label>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          <UserPlus className="size-4" aria-hidden="true" />
          {pending ? dict.common.sending : t.submit}
        </Button>
      </form>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-[var(--border)]" />
        <span className="text-xs text-[var(--muted-foreground)]">
          {dict.auth.login.orContinue}
        </span>
        <span className="h-px flex-1 bg-[var(--border)]" />
      </div>

      <div className="space-y-3">
        <OAuthProviderButton
          provider="google"
          locale={locale}
          nextPath={`/${locale}/onboarding`}
          label={dict.auth.login.continueWithGoogle}
        />
        <OAuthProviderButton
          provider="x"
          locale={locale}
          nextPath={`/${locale}/onboarding`}
          label={dict.auth.login.continueWithX}
        />
        <OAuthProviderButton
          provider="facebook"
          locale={locale}
          nextPath={`/${locale}/onboarding`}
          label={dict.auth.login.continueWithFacebook}
        />
      </div>

      <p className="text-center text-sm text-[var(--muted-foreground)]">
        {t.haveAccount}{" "}
        <Link
          href={`/${locale}/login`}
          className="font-semibold text-[var(--primary)] underline-offset-4 hover:underline"
        >
          {t.signIn}
        </Link>
      </p>
    </div>
  );
}
