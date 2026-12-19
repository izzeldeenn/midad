import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  ImageOff,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { EVENT_STATUSES } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchEvents, type EventView } from "@/lib/events";
import { getSignedEventMediaUrls } from "@/lib/storage";
import { SetupNotice } from "@/components/ui/setup-notice";

function EventCard({
  locale,
  dict,
  event,
  coverUrl,
}: {
  locale: Locale;
  dict: Awaited<ReturnType<typeof getDictionary>>;
  event: EventView;
  coverUrl: string | null;
}) {
  const t = dict.events;
  const statuses = t.statuses as Record<string, string>;
  const universityName =
    locale === "ar" ? event.universityNameAr : event.universityNameEn;
  return (
    <Link href={`/${locale}/events/${event.id}`}>
      <Card className="h-full overflow-hidden transition-colors hover:border-[var(--primary)]">
        <div className="aspect-[16/9] bg-[var(--muted)]">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={event.title}
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
              <ImageOff className="size-9" aria-hidden="true" />
            </span>
          )}
        </div>
        <CardContent className="space-y-2 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                event.status === "published"
                  ? "success"
                  : event.status === "cancelled"
                    ? "destructive"
                    : "outline"
              }
            >
              {statuses[event.status] ?? event.status}
            </Badge>
            {universityName ? <Badge variant="outline">{universityName}</Badge> : null}
          </div>
          <h2 className="font-display text-lg font-bold">{event.title}</h2>
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {formatDate(event.startsAt, locale, {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <MapPin className="size-3.5" aria-hidden="true" />
            {event.location}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <Users className="size-3.5" aria-hidden="true" />
            {formatNumber(event.registrationCount, locale)} {t.registrationsCount}
            {event.capacity ? ` / ${formatNumber(event.capacity, locale)}` : ""}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}

export default async function EventsPage({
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

  const t = dict.events;
  const statuses = t.statuses as Record<string, string>;
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const activeStatus =
    rawStatus && (EVENT_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;
  const { rows } = await fetchEvents(session.supabase, {
    status: activeStatus,
    limit: 24,
  });
  const signedUrls = await getSignedEventMediaUrls(
    session.supabase,
    rows.map((row) => row.coverPath).filter((path): path is string => Boolean(path)),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      {query.deleted ? <Alert variant="success">{t.deletedSuccess}</Alert> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <Badge variant="outline">
            <CalendarDays className="size-3" aria-hidden="true" />
            {dict.nav.events}
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.title}
          </h1>
          <p className="leading-8 text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        <Link
          href={
            session.user
              ? `/${locale}/events/new`
              : `/${locale}/login?next=${encodeURIComponent(`/${locale}/events/new`)}`
          }
          className={buttonVariants()}
        >
          <Plus aria-hidden="true" />
          {t.createEvent}
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/${locale}/events`}
          className={buttonVariants({
            variant: activeStatus ? "outline" : "default",
            size: "sm",
          })}
        >
          {t.filterAll}
        </Link>
        {EVENT_STATUSES.filter((status) => status !== "draft" || session.user).map(
          (status) => (
            <Link
              key={status}
              href={`/${locale}/events?status=${status}`}
              className={buttonVariants({
                variant: activeStatus === status ? "default" : "outline",
                size: "sm",
              })}
            >
              {statuses[status] ?? status}
            </Link>
          ),
        )}
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-12 text-center">
            <CalendarDays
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
          {rows.map((event) => (
            <EventCard
              key={event.id}
              locale={locale}
              dict={dict}
              event={event}
              coverUrl={
                event.coverPath ? (signedUrls[event.coverPath] ?? null) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
