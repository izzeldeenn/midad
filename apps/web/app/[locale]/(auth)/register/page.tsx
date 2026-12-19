import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { RegisterForm } from "@/components/auth/register-form";

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const dict = await getDictionary(locale);
  const t = dict.auth.register;

  return (
    <Card>
      <CardHeader className="gap-2">
        <CardTitle className="font-display text-3xl">{t.title}</CardTitle>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </CardHeader>
      <CardContent>
        <RegisterForm locale={locale} dict={dict} />
      </CardContent>
    </Card>
  );
}
