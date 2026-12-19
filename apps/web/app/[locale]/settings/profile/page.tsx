import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Alert, buttonVariants } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getAcademicTree } from "@/lib/academic";
import { ProfileSettingsForm } from "@/components/settings/profile-form";
import { ProfileImagesForm } from "@/components/settings/profile-images-form";

export default async function ProfileSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const query = await searchParams;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

  if (!session.configured || !session.supabase) return null;
  if (!session.user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/profile`)}`);
  }
  if (!session.profile) return null;

  const tree = await getAcademicTree(session.supabase);
  const t = dict.settings.profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.subtitle}
          </p>
        </div>
        <Link
          href={`/${locale}/u/${session.profile.username}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
          {t.viewPublicProfile}
        </Link>
      </div>

      {query.onboarded ? <Alert variant="success">{dict.onboarding.saved}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updated}</Alert> : null}

      <div className="space-y-6">
        <ProfileImagesForm
          locale={locale}
          dict={dict}
          displayName={session.profile.display_name}
          avatarUrl={session.profile.avatar_url}
          coverUrl={session.profile.cover_url}
        />
        <ProfileSettingsForm
          locale={locale}
          dict={dict}
          tree={tree}
          profile={session.profile}
        />
      </div>
    </div>
  );
}
