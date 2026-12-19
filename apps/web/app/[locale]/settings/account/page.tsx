import { notFound, redirect } from "next/navigation";
import { Download, Mail } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { DeleteAccountForm } from "@/components/settings/delete-account-form";

export default async function AccountSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

  if (!session.configured || !session.supabase) return null;
  if (!session.user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/account`)}`);
  }

  const t = dict.settings.account;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{t.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t.email}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--muted)]/50 px-3.5 py-2.5 text-sm">
            <Mail className="size-4 text-[var(--muted-foreground)]" aria-hidden="true" />
            <span dir="ltr" className="font-medium">
              {session.user.email}
            </span>
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">{t.emailHint}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.exportTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.exportBody}
          </p>
          <a
            href="/api/account/export"
            download="midad-data-export.json"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="size-4" aria-hidden="true" />
            {t.exportButton}
          </a>
        </CardContent>
      </Card>

      <Card className="border-[var(--destructive-border)]">
        <CardHeader>
          <CardTitle className="text-[var(--destructive)]">{t.dangerTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.dangerBody}
          </p>
          <DeleteAccountForm locale={locale} dict={dict} />
        </CardContent>
      </Card>
    </div>
  );
}
