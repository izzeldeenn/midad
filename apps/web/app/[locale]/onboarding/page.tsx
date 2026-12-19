import { notFound, redirect } from "next/navigation";
import type { MembershipType } from "@midad/shared";
import { Badge } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getAcademicTree } from "@/lib/academic";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const dict = await getDictionary(locale);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <SetupNotice
          title={dict.common.notConfiguredTitle}
          body={dict.common.notConfiguredBody}
        />
      </div>
    );
  }

  if (!session.user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/onboarding`)}`);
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

  const [tree, membershipsRes] = await Promise.all([
    getAcademicTree(session.supabase),
    session.supabase
      .from("memberships")
      .select("type")
      .eq("user_id", session.user.id),
  ]);

  const initialMemberships = (
    (membershipsRes.data ?? []) as Array<{ type: MembershipType }>
  ).map((row) => row.type);

  const t = dict.onboarding;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mb-8 space-y-3">
        <Badge variant="outline">{t.eyebrow}</Badge>
        <h1 className="text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
        <p className="max-w-2xl leading-8 text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </div>

      <OnboardingForm
        locale={locale}
        dict={dict}
        tree={tree}
        initialMemberships={initialMemberships}
        initialProfile={{
          university_id: session.profile.university_id,
          faculty_id: session.profile.faculty_id,
          department_id: session.profile.department_id,
          academic_year: session.profile.academic_year,
        }}
      />
    </div>
  );
}
