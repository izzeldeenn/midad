import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { ForgotPasswordForm } from "@/components/auth/forgot-form";

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const dict = await getDictionary(locale);
  const t = dict.auth.forgot;

  return (
    <Card>
      <CardHeader className="gap-2">
        <CardTitle className="font-display text-3xl">{t.title}</CardTitle>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </CardHeader>
      <CardContent>
        <ForgotPasswordForm locale={locale} dict={dict} />
      </CardContent>
    </Card>
  );
}
