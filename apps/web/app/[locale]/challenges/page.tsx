import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Plus, Trophy, Users } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import type { ChallengeStatus } from "@midad/shared";
import {
  formatDate,
  formatNumber,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession, isModeratorSession } from "@/lib/session";
import { fetchChallenges, type ChallengeView } from "@/lib/challenges";
import { SetupNotice } from "@/components/ui/setup-notice";

const STATUS_TABS = ["all", "open", "voting", "closed", "draft"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

function statusBadgeVariant(
  status: ChallengeStatus,
): "success" | "warning" | "secondary" | "outline" {
  switch (status) {
    case "open":
      return "success";
    case "voting":
      return "warning";
    case "draft":
      return "outline";
    default:
      return "secondary";
  }
}

function ChallengeCard({
  locale,
  challenge,
  statusLabels,
  labels,
}: {
  locale: Locale;
  challenge: ChallengeView;
  statusLabels: Record<string, string>;
  labels: {
    submissionsDeadline: string;
    submissionsCount: string;
    category: string;
    globalScope: string;
  };
}) {
  const categoryName =
    locale === "ar" ? challenge.categoryNameAr : challenge.categoryNameEn;
  const universityName =
    locale === "ar"
      ? challenge.universityNameAr
      : challenge.universityNameEn;

  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3 px-5 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusBadgeVariant(challenge.status)}>
            {statusLabels[challenge.status] ?? challenge.status}
          </Badge>
          {categoryName ? (
            <Badge variant="secondary">
              {labels.category}: {categoryName}
            </Badge>
          ) : null}
          <Badge variant="outline">
            {universityName ?? labels.globalScope}
          </Badge>
        </div>

        <Link
          href={`/${locale}/challenges/${challenge.id}`}
          className="font-display text-xl font-bold leading-snug hover:underline"
        >
          {challenge.title}
        </Link>

        <p className="line-clamp-3 text-sm leading-7 text-[var(--muted-foreground)]">
          {challenge.description}
        </p>

        <div className="mt-auto space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted-foreground)]">
          <p className="flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {labels.submissionsDeadline}:{" "}
            {formatDate(challenge.submissionsDeadlineAt, locale, {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <p className="flex items-center gap-1.5">
            <Users className="size-3.5" aria-hidden="true" />
            {formatNumber(challenge.submissionCount, locale)}{" "}
            {labels.submissionsCount}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function ChallengesPage({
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

  const t = dict.challenges;
  const isModerator = isModeratorSession(session);
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const activeTab: StatusTab = (STATUS_TABS as readonly string[]).includes(
    rawStatus ?? "",
  )
    ? (rawStatus as StatusTab)
    : "all";

  const statusFilter: ChallengeStatus | null =
    activeTab === "all" ? null : activeTab;
  const { rows, failed } = await fetchChallenges(
    session.supabase,
    statusFilter,
  );
  const visibleTabs = isModerator
    ? STATUS_TABS
    : STATUS_TABS.filter((tab) => tab !== "draft");

  function tabHref(tab: StatusTab) {
    return tab === "all"
      ? `/${locale}/challenges`
      : `/${locale}/challenges?status=${tab}`;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            <Trophy className="size-8 text-[var(--primary)]" aria-hidden="true" />
            {t.title}
          </h1>
          <p className="text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        {isModerator ? (
          <Link
            href={`/${locale}/challenges/new`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {t.createButton}
          </Link>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.created}</Alert> : null}
      {query.deleted ? <Alert variant="success">{t.deleted}</Alert> : null}
      {failed ? <Alert variant="destructive">{dict.errors.unexpected}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        {visibleTabs.map((tab) => (
          <Link
            key={tab}
            href={tabHref(tab)}
            className={buttonVariants({
              variant: activeTab === tab ? "default" : "outline",
              size: "sm",
            })}
          >
            {t.status[tab]}
          </Link>
        ))}
      </div>

      {rows.length === 0 && !failed ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <Trophy className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {activeTab === "all" ? t.emptyTitle : t.emptyStatusTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {activeTab === "all" ? t.emptyBody : t.emptyStatusBody}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map((challenge) => (
            <ChallengeCard
              key={challenge.id}
              locale={locale}
              challenge={challenge}
              statusLabels={t.status as Record<string, string>}
              labels={{
                submissionsDeadline: t.submissionsDeadline,
                submissionsCount: t.submissionsCount,
                category: t.category,
                globalScope: t.globalScope,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
