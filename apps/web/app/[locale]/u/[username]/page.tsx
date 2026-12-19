import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  ExternalLink as ExternalLinkIcon,
  GraduationCap,
  Pencil,
  Plus,
  Sparkles,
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
import type { ExternalLink, MembershipType } from "@midad/shared";
import {
  formatDate,
  formatNumber,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { localizedName, safeHttpUrl } from "@/lib/localize";
import { createClient } from "@/lib/supabase/server";
import { ARTWORK_LIST_SELECT, mapArtworkRow } from "@/lib/artworks";
import { fetchProfileFollowInfo } from "@/lib/community";
import { fetchUserAchievements } from "@/lib/challenges";
import { fetchProfileAmbassadors } from "@/lib/ambassadors";
import { getSignedMediaUrls } from "@/lib/storage";
import { Avatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/community/follow-button";
import { SetupNotice } from "@/components/ui/setup-notice";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import {
  PortfolioGallery,
  type PortfolioArtwork,
} from "@/components/artworks/portfolio-gallery";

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
  skills: string[] | null;
  external_links: ExternalLink[] | null;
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
      profile = {
        ...row,
        is_public: true,
        skills: row.skills ?? null,
        external_links: row.external_links ?? null,
      };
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

  const [
    membershipsRes,
    universityRes,
    facultyRes,
    departmentRes,
    artworksRes,
    followInfo,
    achievements,
    ambassadors,
  ] = await Promise.all([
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
      session.supabase
        .from("artworks")
        .select(ARTWORK_LIST_SELECT)
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false }),
      fetchProfileFollowInfo(session.supabase, profile.id),
      fetchUserAchievements(session.supabase, profile.id),
      fetchProfileAmbassadors(session.supabase, profile.id),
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

  const rawArtworkRows = Array.isArray(artworksRes.data) ? artworksRes.data : [];
  const mappedArtworks = rawArtworkRows
    .map(mapArtworkRow)
    .filter((item) => isOwner || item.visibility === "public");
  const coverPaths = mappedArtworks
    .map((item) => item.media[0]?.storage_path)
    .filter((path): path is string => Boolean(path));
  const artworkUrls = await getSignedMediaUrls(session.supabase, coverPaths);
  const portfolioItems: PortfolioArtwork[] = mappedArtworks.map((item) => {
    const coverPath = item.media[0]?.storage_path;
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      year: item.year,
      materials: item.materials,
      visibility: item.visibility,
      categorySlug: item.category?.slug ?? null,
      categoryNameAr: item.category?.name_ar ?? null,
      categoryNameEn: item.category?.name_en ?? null,
      tags: item.tags,
      coverUrl: coverPath ? (artworkUrls[coverPath] ?? null) : null,
      created_at: item.created_at,
    };
  });

  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const externalLinks = (Array.isArray(profile.external_links)
    ? profile.external_links
    : []
  )
    .map((link) => {
      if (!link || typeof link !== "object") return null;
      const label = typeof link.label === "string" ? link.label.trim() : "";
      const url = typeof link.url === "string" ? safeHttpUrl(link.url) : null;
      return label && url ? { label, url } : null;
    })
    .filter((link): link is { label: string; url: string } => Boolean(link));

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
              decoding="async"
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
            ) : (
              <FollowButton
                locale={locale}
                dict={dict}
                targetUserId={profile.id}
                initialFollowing={followInfo.viewerFollowing}
                signedIn={Boolean(session.user)}
                loginNext={`/${locale}/u/${profile.username}`}
              />
            )}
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
            <p className="text-xs text-[var(--muted-foreground)]">
              {formatNumber(followInfo.followerCount, locale)}{" "}
              {dict.community.post.followersLabel}
              {" · "}
              {formatNumber(followInfo.followingCount, locale)}{" "}
              {dict.community.post.followingCountLabel}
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
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>{t.portfolioTitle}</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <CopyLinkButton
                  path={`/${locale}/u/${profile.username}`}
                  label={t.shareProfile}
                  copiedLabel={t.shareCopied}
                />
                {isOwner ? (
                  <Link
                    href={`/${locale}/settings/artworks/new`}
                    className={buttonVariants({ size: "sm" })}
                  >
                    <Plus aria-hidden="true" />
                    {t.portfolioOwnCta}
                  </Link>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              <PortfolioGallery
                locale={locale}
                dict={dict}
                items={portfolioItems}
                isOwner={isOwner}
              />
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

          {ambassadors.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BadgeCheck
                    className="size-4 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  {dict.ambassadors.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {ambassadors.map((ambassador) => {
                  const departmentName =
                    locale === "ar"
                      ? ambassador.departmentNameAr
                      : ambassador.departmentNameEn;
                  const universityName =
                    locale === "ar"
                      ? ambassador.universityNameAr
                      : ambassador.universityNameEn;
                  return (
                    <div key={ambassador.id} className="space-y-1 text-sm">
                      <Badge>{dict.ambassadors.ambassadorBadge}</Badge>
                      <p className="font-medium">{departmentName}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {universityName}
                      </p>
                      {ambassador.bio ? (
                        <p className="text-xs leading-6 text-[var(--muted-foreground)]">
                          {ambassador.bio}
                        </p>
                      ) : null}
                      <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                        <CalendarDays
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        {dict.ambassadors.termLabel}:{" "}
                        {formatDate(ambassador.termStart, locale, {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                        {ambassador.termEnd
                          ? ` ${dict.ambassadors.termUntil} ${formatDate(ambassador.termEnd, locale, {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}`
                          : ` — ${dict.ambassadors.termOpen}`}
                      </p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-[var(--primary)]" aria-hidden="true" />
                {t.skillsTitle}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {skills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t.noSkills}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="size-4 text-[var(--primary)]" aria-hidden="true" />
                {t.achievementsTitle}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {achievements.length > 0 ? (
                <ul className="space-y-3">
                  {achievements.map((achievement, index) => (
                    <li
                      key={`${achievement.slug}-${achievement.referenceId ?? "global"}-${index}`}
                      className="flex items-start gap-2.5 text-sm"
                    >
                      <Award
                        className="mt-0.5 size-4 shrink-0 text-[var(--primary)]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-medium">
                          {locale === "ar"
                            ? achievement.nameAr
                            : achievement.nameEn}
                        </p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {locale === "ar"
                            ? achievement.descriptionAr
                            : achievement.descriptionEn}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                          {formatDate(achievement.awardedAt, locale, {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t.achievementsEmpty}
                </p>
              )}
            </CardContent>
          </Card>

          {externalLinks.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ExternalLinkIcon className="size-4 text-[var(--primary)]" aria-hidden="true" />
                  {t.linksTitle}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {externalLinks.map((link) => (
                  <a
                    key={`${link.label}-${link.url}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm transition-colors hover:bg-[var(--muted)]"
                  >
                    <span className="min-w-0 truncate font-medium">
                      {link.label}
                    </span>
                    <ExternalLinkIcon
                      className="size-3.5 shrink-0 text-[var(--muted-foreground)]"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </CardContent>
            </Card>
          ) : null}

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
