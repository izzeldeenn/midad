import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Users } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { PROJECT_STATUSES } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchProjects } from "@/lib/collaboration";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function CollaborationPage({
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

  const t = dict.collaboration;
  const statuses = t.statuses as Record<string, string>;
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const activeStatus =
    rawStatus && (PROJECT_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;
  const { rows } = await fetchProjects(session.supabase, {
    status: activeStatus,
    limit: 24,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      {query.deleted ? <Alert variant="success">{t.deletedSuccess}</Alert> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <Badge variant="outline">
            <Users className="size-3" aria-hidden="true" />
            {dict.nav.collaboration}
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.title}
          </h1>
          <p className="leading-8 text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        <Link
          href={
            session.user
              ? `/${locale}/collaboration/new`
              : `/${locale}/login?next=${encodeURIComponent(`/${locale}/collaboration/new`)}`
          }
          className={buttonVariants()}
        >
          <Plus aria-hidden="true" />
          {t.createProject}
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/${locale}/collaboration`}
          className={buttonVariants({
            variant: activeStatus ? "outline" : "default",
            size: "sm",
          })}
        >
          {t.filterAll}
        </Link>
        {PROJECT_STATUSES.filter(
          (status) => status !== "draft" || session.user,
        ).map((status) => (
          <Link
            key={status}
            href={`/${locale}/collaboration?status=${status}`}
            className={buttonVariants({
              variant: activeStatus === status ? "default" : "outline",
              size: "sm",
            })}
          >
            {statuses[status] ?? status}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-12 text-center">
            <Users
              className="mx-auto size-10 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-xl font-bold">
              {activeStatus ? t.noResultsTitle : t.emptyTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              {activeStatus ? t.noResultsBody : t.emptyBody}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((project) => (
            <Link key={project.id} href={`/${locale}/collaboration/${project.id}`}>
              <Card className="h-full transition-colors hover:border-[var(--primary)]">
                <CardContent className="space-y-3 px-5 py-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        project.status === "open"
                          ? "success"
                          : project.status === "draft"
                            ? "outline"
                            : "secondary"
                      }
                    >
                      {statuses[project.status] ?? project.status}
                    </Badge>
                    <Badge variant="outline">
                      <Users className="size-3" aria-hidden="true" />
                      {formatNumber(project.memberCount, locale)} /{" "}
                      {formatNumber(project.maxMembers, locale)} {t.membersCount}
                    </Badge>
                  </div>
                  <h2 className="font-display text-lg font-bold">{project.title}</h2>
                  <p className="line-clamp-3 text-sm leading-7 text-[var(--muted-foreground)]">
                    {project.description || t.detail.noDescription}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t.ownerLabel}: {project.ownerDisplayName} · @
                    {project.ownerUsername}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t.deadlineLabel}:{" "}
                    {project.deadline
                      ? formatDate(project.deadline, locale, {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })
                      : t.noDeadline}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
