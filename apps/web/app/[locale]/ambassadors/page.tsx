import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, GraduationCap, Megaphone } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@midad/ui";
import { formatDate, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession, isModeratorSession } from "@/lib/session";
import { localizedName } from "@/lib/localize";
import {
  fetchDepartmentAmbassadors,
  type AmbassadorView,
} from "@/lib/ambassadors";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import {
  AmbassadorAppointForm,
  AmbassadorRemoveButton,
  type DepartmentOption,
} from "@/components/ambassadors/ambassador-manage";

interface NamedRow {
  name_ar: string;
  name_en: string;
}

interface RawDepartmentRow {
  id: string;
  name_ar: string;
  name_en: string;
  faculties:
    | {
        name_ar: string;
        name_en: string;
        university_id: string;
        universities:
          | {
              id: string;
              name_ar: string;
              name_en: string;
            }
          | Array<{
              id: string;
              name_ar: string;
              name_en: string;
            }>
          | null;
      }
    | Array<{
        name_ar: string;
        name_en: string;
        university_id: string;
        universities:
          | {
              id: string;
              name_ar: string;
              name_en: string;
            }
          | Array<{
              id: string;
              name_ar: string;
              name_en: string;
            }>
          | null;
      }>
    | null;
}

function relationOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function termLabel(
  ambassador: AmbassadorView,
  labels: { termUntil: string; termOpen: string },
  locale: Locale,
): string {
  if (!ambassador.termEnd) {
    return `${formatDate(ambassador.termStart, locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    })} — ${labels.termOpen}`;
  }
  return `${formatDate(ambassador.termStart, locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  })} ${labels.termUntil} ${formatDate(ambassador.termEnd, locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}`;
}

function AmbassadorCard({
  locale,
  dict,
  ambassador,
  canRemove,
}: {
  locale: Locale;
  dict: Awaited<ReturnType<typeof getDictionary>>;
  ambassador: AmbassadorView;
  canRemove: boolean;
}) {
  const t = dict.ambassadors;
  const departmentName =
    locale === "ar" ? ambassador.departmentNameAr : ambassador.departmentNameEn;
  const facultyName =
    locale === "ar" ? ambassador.facultyNameAr : ambassador.facultyNameEn;
  const universityName =
    locale === "ar" ? ambassador.universityNameAr : ambassador.universityNameEn;

  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3 px-5 py-5">
        <div className="flex items-start gap-3">
          <Avatar
            name={ambassador.displayName ?? ambassador.username ?? "?"}
            src={ambassador.avatarUrl}
            size="md"
          />
          <div className="min-w-0">
            {ambassador.username ? (
              <Link
                href={`/${locale}/u/${ambassador.username}`}
                className="font-semibold hover:underline"
              >
                {ambassador.displayName ?? ambassador.username}
              </Link>
            ) : (
              <p className="font-semibold">{ambassador.displayName ?? "—"}</p>
            )}
            {ambassador.username ? (
              <p dir="ltr" className="text-xs text-[var(--muted-foreground)]">
                @{ambassador.username}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            <Megaphone className="size-3" aria-hidden="true" />
            {t.ambassadorBadge}
          </Badge>
          {!ambassador.isActive ? (
            <Badge variant="secondary">{t.inactive}</Badge>
          ) : null}
        </div>

        <p className="text-sm leading-6">{departmentName}</p>
        <p className="text-xs leading-5 text-[var(--muted-foreground)]">
          {facultyName} · {universityName}
        </p>

        {ambassador.bio ? (
          <p className="whitespace-pre-line text-sm leading-7 text-[var(--muted-foreground)]">
            {ambassador.bio}
          </p>
        ) : null}

        <p className="mt-auto flex items-center gap-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted-foreground)]">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          {t.termLabel}: {termLabel(ambassador, t, locale)}
        </p>

        {canRemove && ambassador.isActive ? (
          <AmbassadorRemoveButton
            locale={locale}
            dict={dict}
            ambassadorId={ambassador.id}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

export default async function AmbassadorsPage({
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

  const t = dict.ambassadors;
  const isModerator = isModeratorSession(session);
  const ambassadors = await fetchDepartmentAmbassadors(session.supabase, {
    includeInactive: isModerator,
    limit: 100,
  });
  const activeAmbassadors = ambassadors.filter((item) => item.isActive);
  const inactiveAmbassadors = ambassadors.filter((item) => !item.isActive);

  let departments: DepartmentOption[] = [];
  if (isModerator) {
    const { data } = await session.supabase
      .from("departments")
      .select(
        "id, name_ar, name_en, faculties(name_ar, name_en, university_id, universities(id, name_ar, name_en))",
      )
      .order("name_ar", { ascending: true });

    const hasGlobalStaff = session.roles.some((role) =>
      ["administrator", "global_moderator"].includes(role.slug),
    );
    const scopedUniversityIds = new Set(
      session.roles
        .filter(
          (role) =>
            role.slug === "university_moderator" && role.universityId,
        )
        .map((role) => role.universityId as string),
    );

    departments = ((data ?? []) as unknown as RawDepartmentRow[])
      .map((row) => {
        const faculty = relationOne(row.faculties);
        const university = relationOne(faculty?.universities);
        if (!faculty || !university) return null;
        if (
          !hasGlobalStaff &&
          !scopedUniversityIds.has(faculty.university_id)
        ) {
          return null;
        }
        const departmentName = localizedName(row as unknown as NamedRow, locale);
        const universityName = localizedName(university, locale);
        return {
          id: row.id,
          label: `${departmentName} · ${universityName}`,
        } satisfies DepartmentOption;
      })
      .filter((item): item is DepartmentOption => item !== null);
  }

  const manageableDepartmentIds = new Set(
    departments.map((department) => department.id),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-1.5">
        <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          <Megaphone
            className="size-8 text-[var(--primary)]"
            aria-hidden="true"
          />
          {t.title}
        </h1>
        <p className="max-w-2xl text-[var(--muted-foreground)]">{t.subtitle}</p>
      </div>

      {isModerator ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap
                className="size-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              {t.manageTitle}
            </CardTitle>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              {t.manageBody}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <h3 className="font-semibold">{t.appointTitle}</h3>
            <AmbassadorAppointForm
              locale={locale}
              dict={dict}
              departments={departments}
            />
          </CardContent>
        </Card>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold">{t.listTitle}</h2>
        {activeAmbassadors.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center px-6 py-12 text-center">
              <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
                <Megaphone className="size-7" aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-xl font-bold">
                {t.emptyTitle}
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
                {t.emptyBody}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeAmbassadors.map((ambassador) => (
              <AmbassadorCard
                key={ambassador.id}
                locale={locale}
                dict={dict}
                ambassador={ambassador}
                canRemove={
                  isModerator &&
                  manageableDepartmentIds.has(ambassador.departmentId)
                }
              />
            ))}
          </div>
        )}
      </section>

      {isModerator && inactiveAmbassadors.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">
            {t.inactiveListTitle}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inactiveAmbassadors.map((ambassador) => (
              <AmbassadorCard
                key={ambassador.id}
                locale={locale}
                dict={dict}
                ambassador={ambassador}
                canRemove={false}
              />
            ))}
          </div>
        </section>
      ) : null}

      {isModerator && departments.length === 0 ? (
        <Alert variant="warning">{t.noDepartments}</Alert>
      ) : null}
    </div>
  );
}
