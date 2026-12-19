import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  GraduationCap,
  Image as ImageIcon,
  Pencil,
  UserRound,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@midad/ui";
import type { MembershipType } from "@midad/shared";
import {
  formatDate,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { localizedName } from "@/lib/localize";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";

interface PublicProfileView {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  locale: string;
  university_id: string | null;
  faculty_id: string | null;
  department_id: string | null;
  academic_year: string | null;
  show_university: boolean;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

interface NamedRow {
  id: string;
  name_ar: string;
  name_en: string;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; username: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, username } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);
  const supabase = await createClient();

  if (!supabase) {
    return { title: dict.profile.seoTitle };
  }

  const { data } = await supabase.rpc("get_public_profile", {
    p_username: username.toLowerCase(),
  });
  const row = (Array.isArray(data) ? data[0] : data) as
    | Pick<PublicProfileView, "display_name" | "bio">
    | undefined;

  if (!row) {
    return { title: dict.profile.notFoundTitle };
  }

  return {
    title: row.display_name,
    description: row.bio ?? dict.profile.publicProfile,
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ locale: string; username: string }>;
}) {
  const { locale: rawLocale, username: rawUsername } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const username = rawUsername.trim().toLowerCase();

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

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

  let profile: PublicProfileView | null = null;
  let isOwner = false;

  if (session.user) {
    const { data } = await session.supabase
      .from("profiles")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (data) {
      profile = data as PublicProfileView;
      isOwner = profile.id === session.user.id;
    }
  }

  if (!profile) {
    const { data } = await session.supabase.rpc("get_public_profile", {
      p_username: username,
    });
    const row = (Array.isArray(data) ? data[0] : data) as
      | Omit<PublicProfileView, "is_public">
      | undefined;
    if (row) {
      profile = { ...row, is_public: true };
    }
  }

  const t = dict.profile;

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <UserRound className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{t.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{t.notFoundBody}</p>
        <Link
          href={`/${locale}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {dict.common.backHome}
        </Link>
      </div>
    );
  }

  const [membershipsRes, universityRes, facultyRes, departmentRes] =
    await Promise.all([
      session.supabase
        .from("memberships")
        .select("type, is_primary, verified_at")
        .eq("user_id", profile.id)
        .order("is_primary", { ascending: false }),
      profile.university_id
        ? session.supabase
            .from("universities")
            .select("id, name_ar, name_en")
            .eq("id", profile.university_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      profile.faculty_id
        ? session.supabase
            .from("faculties")
            .select("id, name_ar, name_en")
            .eq("id", profile.faculty_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      profile.department_id
        ? session.supabase
            .from("departments")
            .select("id, name_ar, name_en")
            .eq("id", profile.department_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const memberships = (membershipsRes.data ?? []) as Array<{
    type: MembershipType;
    is_primary: boolean;
    verified_at: string | null;
  }>;
  const university = universityRes.data as NamedRow | null;
  const faculty = facultyRes.data as NamedRow | null;
  const department = departmentRes.data as NamedRow | null;
  const hasAcademic = Boolean(university || faculty || department);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
      {isOwner && !profile.is_public ? (
        <Alert variant="warning" className="mb-4">
          {t.privatePreview}
        </Alert>
      ) : null}

      <Card className="overflow-hidden">
        <div className="hero-wash relative h-36 sm:h-48">
          {profile.cover_url ? (
            <img
              src={profile.cover_url}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <div className="bg-paper-grid absolute inset-0 opacity-70" aria-hidden="true" />
          )}
        </div>

        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <Avatar
                name={profile.display_name}
                src={profile.avatar_url}
                size="xl"
                className="size-24 text-3xl sm:size-28 sm:text-4xl"
              />
            </div>
            {isOwner ? (
              <Link
                href={`/${locale}/settings/profile`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                {t.editProfile}
              </Link>
            ) : null}
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {profile.display_name}
              </h1>
              {!profile.is_public ? (
                <Badge variant="secondary">{t.privateBadge}</Badge>
              ) : null}
            </div>
            <p dir="ltr" className="text-sm font-medium text-[var(--muted-foreground)]">
              @{profile.username}
            </p>

            {memberships.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {memberships.map((membership) => (
                  <Badge
                    key={membership.type}
                    variant={membership.verified_at ? "success" : "default"}
                  >
                    {membership.verified_at ? (
                      <BadgeCheck className="size-3" aria-hidden="true" />
                    ) : null}
                    {dict.memberships[membership.type].label}
                    {membership.verified_at ? ` · ${dict.memberships.verified}` : ""}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t.publicProfile}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-8 text-[var(--muted-foreground)]">
                {profile.bio || t.noBio}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.portfolioTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-6 py-12 text-center">
                <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--card)] text-[var(--muted-foreground)] shadow-sm">
                  <ImageIcon className="size-7" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-bold">{t.portfolioEmptyTitle}</h3>
                <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
                  {t.portfolioEmptyBody}
                </p>
                {isOwner ? (
                  <Link
                    href={`/${locale}/settings/profile`}
                    className={`${buttonVariants({ size: "sm" })} mt-5`}
                  >
                    {t.portfolioOwnCta}
                  </Link>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <GraduationCap className="size-4 text-[var(--primary)]" aria-hidden="true" />
                {t.academic}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {profile.show_university && hasAcademic ? (
                <>
                  {university ? (
                    <div className="flex items-start gap-2.5">
                      <Building2 className="mt-0.5 size-4 shrink-0 text-[var(--muted-foreground)]" aria-hidden="true" />
                      <span>{localizedName(university, locale)}</span>
                    </div>
                  ) : null}
                  {faculty ? (
                    <p className="ps-6 text-[var(--muted-foreground)]">
                      {localizedName(faculty, locale)}
                    </p>
                  ) : null}
                  {department ? (
                    <p className="ps-6 text-[var(--muted-foreground)]">
                      {localizedName(department, locale)}
                    </p>
                  ) : null}
                  {profile.academic_year ? (
                    <p className="ps-6 text-[var(--muted-foreground)]">
                      {profile.academic_year}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-[var(--muted-foreground)]">{t.hiddenAcademic}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-2.5 px-6 py-4 text-sm text-[var(--muted-foreground)]">
              <CalendarDays className="size-4" aria-hidden="true" />
              {t.joined} {formatDate(profile.created_at, locale, { month: "long", year: "numeric" })}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
