import { notFound } from "next/navigation";
import { Alert, Card, CardContent, CardHeader, CardTitle } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const dict = await getDictionary(locale);
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : undefined;
  const next = typeof query.next === "string" ? query.next : undefined;
  const t = dict.auth.login;

  return (
    <Card>
      <CardHeader className="gap-2">
        <CardTitle className="font-display text-3xl">{t.title}</CardTitle>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {query.reset ? <Alert variant="success">{t.resetSuccess}</Alert> : null}
        {query.deleted ? <Alert variant="success">{t.deletedNotice}</Alert> : null}
        {error === "callback" ? <Alert variant="destructive">{t.callbackError}</Alert> : null}
        {error === "config" ? <Alert variant="warning">{t.configError}</Alert> : null}
        <LoginForm locale={locale} dict={dict} nextPath={next} />
      </CardContent>
    </Card>
  );
}
