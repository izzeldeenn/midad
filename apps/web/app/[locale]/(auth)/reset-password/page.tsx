import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Card, CardContent, CardHeader, CardTitle, buttonVariants } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "@/components/auth/reset-form";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const dict = await getDictionary(locale);
  const t = dict.auth.reset;

  const supabase = await createClient();
  if (!supabase) {
    return (
      <SetupNotice
        title={dict.common.notConfiguredTitle}
        body={dict.common.notConfiguredBody}
      />
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Card>
        <CardHeader className="gap-2">
          <CardTitle className="font-display text-3xl">{t.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Alert variant="warning">{t.invalidLink}</Alert>
          <Link
            href={`/${locale}/forgot-password`}
            className={buttonVariants({ size: "md" })}
          >
            {dict.auth.forgot.submit}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="gap-2">
        <CardTitle className="font-display text-3xl">{t.title}</CardTitle>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </CardHeader>
      <CardContent>
        <ResetPasswordForm locale={locale} dict={dict} />
      </CardContent>
    </Card>
  );
}
