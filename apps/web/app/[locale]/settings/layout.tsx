import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { SettingsNav } from "@/components/settings/settings-nav";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function SettingsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

  if (!session.configured || !session.supabase) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <SetupNotice
          title={dict.settings.supabaseMissingTitle}
          body={dict.settings.supabaseMissingBody}
        />
      </div>
    );
  }

  if (!session.user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/profile`)}`);
  }

  if (!session.profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <SetupNotice
          title={dict.errors.profile_not_found}
          body={dict.errors.unexpected}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mb-8 space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {dict.settings.title}
        </h1>
        <p className="text-[var(--muted-foreground)]">{dict.settings.subtitle}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-[240px_1fr] md:items-start">
        <SettingsNav locale={locale} labels={dict.settings.tabs} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
