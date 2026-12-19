import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  Clock,
  Flag,
  ShieldAlert,
  Users,
} from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import {
  formatDate,
  formatNumber,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession, isModeratorSession } from "@/lib/session";
import { localizedName } from "@/lib/localize";
import { fetchModerationReports } from "@/lib/community";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { ReviewRequestForm } from "@/components/admin/review-request-form";
import { ReportReviewForm } from "@/components/admin/report-review-form";

interface RelationNamed {
  name_ar: string;
  name_en: string;
}

interface PendingRequestRow {
  id: string;
  user_id: string;
  academic_year: string;
  method: string;
  note: string | null;
  created_at: string;
  profiles: { username: string; display_name: string; avatar_url: string | null } | null;
  universities: RelationNamed | null;
  faculties: RelationNamed | null;
  departments: RelationNamed | null;
}

interface AuditRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

interface RoleRow {
  id: string;
  university_id: string | null;
  granted_at: string;
  roles: { slug: string; name_ar: string; name_en: string } | null;
  profiles: { username: string; display_name: string } | null;
  universities: RelationNamed | null;
}

function relationOf<T>(value: unknown): T | null {
  if (!value) return null;
  if (Array.isArray(value)) return (value[0] as T | undefined) ?? null;
  return value as T;
}

export default async function AdminPage({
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

  if (!session.user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/admin`)}`);
  }

  const t = dict.admin;

  if (!isModeratorSession(session)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{t.notAuthorizedTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{t.notAuthorizedBody}</p>
        <Link
          href={`/${locale}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {dict.common.backHome}
        </Link>
      </div>
    );
  }

  const supabase = session.supabase;

  const [
    profilesCountRes,
    membershipsCountRes,
    pendingCountRes,
    universitiesCountRes,
    requestsRes,
    logsRes,
    rolesRes,
    openReports,
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("memberships").select("id", { count: "exact", head: true }),
    supabase
      .from("verification_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase.from("universities").select("id", { count: "exact", head: true }),
    supabase
      .from("verification_requests")
      .select(
        "id, user_id, academic_year, method, note, created_at, profiles!verification_requests_user_id_fkey(username, display_name, avatar_url), universities!verification_requests_university_id_fkey(name_ar, name_en), faculties!verification_requests_faculty_id_fkey(name_ar, name_en), departments!verification_requests_department_id_fkey(name_ar, name_en)",
      )
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("audit_logs")
      .select("id, action, entity_type, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("user_roles")
      .select(
        "id, university_id, granted_at, roles(slug, name_ar, name_en), profiles!user_roles_user_id_fkey(username, display_name), universities(name_ar, name_en)",
      )
      .order("granted_at", { ascending: false })
      .limit(12),
    fetchModerationReports(supabase, "open", 50),
  ]);

  const pendingRequests = (requestsRes.data ?? []) as unknown as PendingRequestRow[];
  const auditLogs = (logsRes.data ?? []) as AuditRow[];
  const roleRows = (rolesRes.data ?? []) as unknown as RoleRow[];

  const stats = [
    {
      label: t.stats.users,
      value: profilesCountRes.count ?? 0,
      icon: Users,
    },
    {
      label: t.stats.memberships,
      value: membershipsCountRes.count ?? 0,
      icon: BadgeCheck,
    },
    {
      label: t.stats.pendingVerifications,
      value: pendingCountRes.count ?? 0,
      icon: Clock,
    },
    {
      label: t.stats.universities,
      value: universitiesCountRes.count ?? 0,
      icon: Building2,
    },
    {
      label: t.statsReports,
      value: openReports.length,
      icon: Flag,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
        <p className="text-[var(--muted-foreground)]">{t.subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between gap-4 px-5 pt-5">
                <div>
                  <p className="text-xs font-semibold text-[var(--muted-foreground)]">
                    {stat.label}
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold">
                    {formatNumber(stat.value, locale)}
                  </p>
                </div>
                <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t.reportsTitle}</h2>
        {openReports.length === 0 ? (
          <Card>
            <CardContent className="px-6 pt-6 text-sm text-[var(--muted-foreground)]">
              {t.reportsEmpty}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {openReports.map((report) => {
              const reasonLabel =
                (dict.community.report.reasons as Record<string, string>)[
                  report.reason
                ] ?? report.reason;
              const targetLabel =
                (t.reportTargetTypes as Record<string, string>)[
                  report.target_type
                ] ?? report.target_type;
              return (
                <Card key={report.id}>
                  <CardContent className="space-y-4 px-5 pt-5 sm:px-6 sm:pt-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{targetLabel}</Badge>
                        <Badge variant="warning">{reasonLabel}</Badge>
                      </div>
                      <span className="text-xs text-[var(--muted-foreground)]">
                        {formatDate(report.created_at, locale)}
                      </span>
                    </div>

                    <div className="space-y-1 rounded-xl bg-[var(--muted)]/50 p-4 text-sm">
                      <p className="text-xs font-semibold text-[var(--muted-foreground)]">
                        {t.reportTarget}
                      </p>
                      <p className="whitespace-pre-line break-words leading-7">
                        {report.target_preview || t.reportNoPreview}
                      </p>
                      {report.target_author_username ? (
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {t.reportByAuthor}{" "}
                          <Link
                            href={`/${locale}/u/${report.target_author_username}`}
                            dir="ltr"
                            className="hover:underline"
                          >
                            @{report.target_author_username}
                          </Link>
                        </p>
                      ) : null}
                    </div>

                    {report.details ? (
                      <p className="whitespace-pre-line break-words text-sm leading-7">
                        <span className="font-semibold">
                          {t.reportReason}:
                        </span>{" "}
                        {report.details}
                      </p>
                    ) : null}

                    <p className="text-xs text-[var(--muted-foreground)]">
                      {t.reportReporter}:{" "}
                      {report.reporter_username ? (
                        <Link
                          href={`/${locale}/u/${report.reporter_username}`}
                          dir="ltr"
                          className="hover:underline"
                        >
                          @{report.reporter_username}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </p>

                    <ReportReviewForm
                      locale={locale}
                      dict={dict}
                      reportId={report.id}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">{t.requestsTitle}</h2>
        {pendingRequests.length === 0 ? (
          <Card>
            <CardContent className="px-6 pt-6 text-sm text-[var(--muted-foreground)]">
              {t.requestsEmpty}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {pendingRequests.map((request) => {
              const applicant = relationOf<{
                username: string;
                display_name: string;
                avatar_url: string | null;
              }>(request.profiles);
              const university = relationOf<RelationNamed>(request.universities);
              const faculty = relationOf<RelationNamed>(request.faculties);
              const department = relationOf<RelationNamed>(request.departments);
              const methodLabel =
                (
                  t.methodValues as Record<string, string>
                )[request.method] ?? request.method;

              return (
                <Card key={request.id}>
                  <CardContent className="space-y-5 px-5 pt-5 sm:px-6 sm:pt-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={applicant?.display_name ?? "?"}
                          src={applicant?.avatar_url}
                          size="md"
                        />
                        <div>
                          <p className="font-semibold">
                            {applicant?.display_name ?? "—"}
                          </p>
                          <p dir="ltr" className="text-xs text-[var(--muted-foreground)]">
                            @{applicant?.username ?? "unknown"}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{methodLabel}</Badge>
                        <Badge variant="secondary">
                          {formatDate(request.created_at, locale)}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid gap-2 rounded-xl bg-[var(--muted)]/50 p-4 text-sm sm:grid-cols-3">
                      <div>
                        <p className="text-xs font-semibold text-[var(--muted-foreground)]">
                          {t.academic}
                        </p>
                        <p className="mt-1 font-medium">
                          {localizedName(university, locale) || "—"}
                        </p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {localizedName(faculty, locale)}
                          {department ? ` · ${localizedName(department, locale)}` : ""}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[var(--muted-foreground)]">
                          {dict.profile.academicYear}
                        </p>
                        <p className="mt-1 font-medium">{request.academic_year}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[var(--muted-foreground)]">
                          {t.note}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
                          {request.note || "—"}
                        </p>
                      </div>
                    </div>

                    <ReviewRequestForm
                      locale={locale}
                      dict={dict}
                      requestId={request.id}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4">
          <h2 className="text-xl font-bold">{t.rolesTitle}</h2>
          <Card>
            <CardContent className="px-5 pt-5 sm:px-6">
              {roleRows.length === 0 ? (
                <p className="pb-1 text-sm text-[var(--muted-foreground)]">
                  {t.rolesEmpty}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {roleRows.map((row) => {
                    const role = relationOf<{
                      slug: string;
                      name_ar: string;
                      name_en: string;
                    }>(row.roles);
                    const user = relationOf<{
                      username: string;
                      display_name: string;
                    }>(row.profiles);
                    const university = relationOf<RelationNamed>(row.universities);
                    return (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium">
                            {user?.display_name ?? "—"}{" "}
                            <span dir="ltr" className="text-xs text-[var(--muted-foreground)]">
                              @{user?.username ?? "unknown"}
                            </span>
                          </p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {role ? localizedName(role, locale) : "—"}
                            {row.university_id
                              ? ` · ${localizedName(university, locale)}`
                              : ""}
                          </p>
                        </div>
                        <Badge variant="outline">
                          {university
                            ? localizedName(university, locale)
                            : t.scopeGlobal}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">{t.recentAudit}</h2>
          <Card>
            <CardContent className="px-5 pt-5 sm:px-6">
              {auditLogs.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t.noAudit}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {auditLogs.map((log) => (
                    <li key={log.id} className="py-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{log.action}</span>
                        <span className="text-xs text-[var(--muted-foreground)]">
                          {formatDate(log.created_at, locale)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                        {log.entity_type}
                        {log.entity_id ? ` · ${log.entity_id.slice(0, 8)}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
