import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Images, Plus } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import type { ExhibitionStatus } from "@midad/shared";
import {
  formatDate,
  formatNumber,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession, isModeratorSession } from "@/lib/session";
import { fetchExhibitions, type ExhibitionView } from "@/lib/exhibitions";
import { getSignedMediaUrls } from "@/lib/storage";
import { SetupNotice } from "@/components/ui/setup-notice";

const STATUS_TABS = ["all", "published", "archived", "draft"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

function statusBadgeVariant(
  status: ExhibitionStatus,
): "success" | "secondary" | "outline" {
  switch (status) {
    case "published":
      return "success";
    case "draft":
      return "outline";
    default:
      return "secondary";
  }
}

function ExhibitionCard({
  locale,
  exhibition,
  coverUrl,
  statusLabels,
  labels,
}: {
  locale: Locale;
  exhibition: ExhibitionView;
  coverUrl: string | null;
  statusLabels: Record<string, string>;
  labels: {
    artworksCount: string;
    globalScope: string;
    startsAt: string;
    endsAt: string;
    noDates: string;
  };
}) {
  const universityName =
    locale === "ar"
      ? exhibition.universityNameAr
      : exhibition.universityNameEn;

  const dateLine = (() => {
    const parts: string[] = [];
    if (exhibition.startsAt) {
      parts.push(
        `${labels.startsAt}: ${formatDate(exhibition.startsAt, locale, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}`,
      );
    }
    if (exhibition.endsAt) {
      parts.push(
        `${labels.endsAt}: ${formatDate(exhibition.endsAt, locale, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}`,
      );
    }
    return parts.length > 0 ? parts.join(" · ") : labels.noDates;
  })();

  return (
    <Card className="h-full overflow-hidden">
      <Link
        href={`/${locale}/exhibitions/${exhibition.id}`}
        className="relative block aspect-[16/9] overflow-hidden bg-[var(--muted)]"
      >
        {coverUrl ? (
          <img
            decoding="async"
            src={coverUrl}
            alt={exhibition.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
            <Images className="size-10" aria-hidden="true" />
          </span>
        )}
      </Link>
      <CardContent className="flex h-full flex-col gap-3 px-5 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusBadgeVariant(exhibition.status)}>
            {statusLabels[exhibition.status] ?? exhibition.status}
          </Badge>
          <Badge variant="outline">
            {universityName ?? labels.globalScope}
          </Badge>
        </div>

        <Link
          href={`/${locale}/exhibitions/${exhibition.id}`}
          className="font-display text-xl font-bold leading-snug hover:underline"
        >
          {exhibition.title}
        </Link>

        <p className="line-clamp-3 text-sm leading-7 text-[var(--muted-foreground)]">
          {exhibition.description}
        </p>

        <div className="mt-auto space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted-foreground)]">
          <p className="flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {dateLine}
          </p>
          <p className="flex items-center gap-1.5">
            <Images className="size-3.5" aria-hidden="true" />
            {formatNumber(exhibition.artworkCount, locale)}{" "}
            {labels.artworksCount}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function ExhibitionsPage({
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

  const t = dict.exhibitions;
  const isModerator = isModeratorSession(session);
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const activeTab: StatusTab = (STATUS_TABS as readonly string[]).includes(
    rawStatus ?? "",
  )
    ? (rawStatus as StatusTab)
    : "all";

  const statusFilter: ExhibitionStatus | null =
    activeTab === "all" ? null : activeTab;
  const { rows, failed } = await fetchExhibitions(
    session.supabase,
    statusFilter,
  );

  const coverPaths = rows
    .map((row) => row.coverPath)
    .filter((path): path is string => Boolean(path));
  const signedUrls = await getSignedMediaUrls(session.supabase, coverPaths);

  const visibleTabs = isModerator
    ? STATUS_TABS
    : STATUS_TABS.filter((tab) => tab !== "draft");

  function tabHref(tab: StatusTab) {
    return tab === "all"
      ? `/${locale}/exhibitions`
      : `/${locale}/exhibitions?status=${tab}`;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            <Images
              className="size-8 text-[var(--primary)]"
              aria-hidden="true"
            />
            {t.title}
          </h1>
          <p className="text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        {isModerator ? (
          <Link
            href={`/${locale}/exhibitions/new`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {t.createButton}
          </Link>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.created}</Alert> : null}
      {query.deleted ? <Alert variant="success">{t.deleted}</Alert> : null}
      {failed ? (
        <Alert variant="destructive">{dict.errors.unexpected}</Alert>
      ) : null}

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
              <Images className="size-7" aria-hidden="true" />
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((exhibition) => (
            <ExhibitionCard
              key={exhibition.id}
              locale={locale}
              exhibition={exhibition}
              coverUrl={
                exhibition.coverPath
                  ? (signedUrls[exhibition.coverPath] ?? null)
                  : null
              }
              statusLabels={t.status as Record<string, string>}
              labels={{
                artworksCount: t.artworksCount,
                globalScope: t.globalScope,
                startsAt: t.startsAt,
                endsAt: t.endsAt,
                noDates: t.noDates,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
