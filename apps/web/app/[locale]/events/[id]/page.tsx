import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ImageOff,
  MapPin,
  Pencil,
  Users,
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
import { eventIdSchema } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  fetchEventDetail,
  fetchEventMedia,
  fetchEventRegistrations,
} from "@/lib/events";
import { getSignedEventMediaUrls } from "@/lib/storage";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import {
  DeleteEventButton,
  DeleteEventMediaButton,
  EventImageUploadForm,
  EventRegistrationButton,
} from "@/components/events/event-forms";

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale, id } = await params;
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
  const d = t.detail;
  const statuses = t.statuses as Record<string, string>;
  const parsedId = eventIdSchema.safeParse(id);
  const event = parsedId.success
    ? await fetchEventDetail(session.supabase, parsedId.data)
    : null;
  if (!event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <CalendarDays className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{d.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/events`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {d.backToEvents}
        </Link>
      </div>
    );
  }

  const [media, participants] = await Promise.all([
    fetchEventMedia(session.supabase, event.id),
    fetchEventRegistrations(session.supabase, event.id),
  ]);
  const signedUrls = await getSignedEventMediaUrls(
    session.supabase,
    media.map((item) => item.storagePath),
  );

  const isUpcoming = event.isUpcoming;
  const isFull =
    event.capacity !== null && event.registrationCount >= event.capacity;
  const canRegister =
    session.user &&
    event.status === "published" &&
    isUpcoming &&
    (!isFull || event.isRegistered);
  const universityName =
    locale === "ar" ? event.universityNameAr : event.universityNameEn;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/${locale}/events`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
          {d.backToEvents}
        </Link>
        {event.isManager ? (
          <div className="flex flex-wrap items-start gap-2">
            <Link
              href={`/${locale}/events/${event.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              {d.edit}
            </Link>
            <DeleteEventButton locale={locale} dict={dict} eventId={event.id} />
          </div>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.createdSuccess}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updatedSuccess}</Alert> : null}
      {query.registered ? (
        <Alert variant="success">{t.registeredSuccess}</Alert>
      ) : null}
      {query.cancelled ? (
        <Alert variant="success">{t.cancelledRegistrationSuccess}</Alert>
      ) : null}

      {media.length > 0 ? (
        <div className="grid gap-2 overflow-hidden rounded-2xl border border-[var(--border)] sm:grid-cols-2">
          {media.map((item) => {
            const url = signedUrls[item.storagePath];
            return url ? (
              <img
                key={item.id}
                src={url}
                alt={event.title}
                className="aspect-[16/9] w-full object-cover"
              />
            ) : null;
          })}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div className="space-y-3">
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
              {universityName ? (
                <Badge variant="outline">{universityName}</Badge>
              ) : null}
              <Badge variant="secondary">
                <Users className="size-3" aria-hidden="true" />
                {formatNumber(event.registrationCount, locale)}{" "}
                {t.registrationsCount}
                {event.capacity
                  ? ` / ${formatNumber(event.capacity, locale)}`
                  : ""}
              </Badge>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {event.title}
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              {d.organizerLabel}: {event.creatorDisplayName} (@
              {event.creatorUsername})
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{d.descriptionTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="whitespace-pre-line text-sm leading-8 text-[var(--muted-foreground)]">
                {event.description}
              </p>
              <div className="grid gap-2 border-t border-[var(--border)] pt-3 text-sm">
                <p className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                  <span className="font-medium">{d.startsAtLabel}:</span>{" "}
                  {formatDate(event.startsAt, locale, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
                {event.endsAt ? (
                  <p className="flex items-center gap-2">
                    <CalendarDays className="size-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                    <span className="font-medium">{d.endsAtLabel}:</span>{" "}
                    {formatDate(event.endsAt, locale, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                ) : null}
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                  <span className="font-medium">{d.locationLabel}:</span>{" "}
                  {event.location}
                </p>
                <p className="flex items-center gap-2">
                  <Users className="size-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                  <span className="font-medium">{d.capacityLabel}:</span>{" "}
                  {event.capacity
                    ? formatNumber(event.capacity, locale)
                    : d.capacityUnlimited}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {event.isRegistered ? (
                <Badge variant="success">{d.registeredBadge}</Badge>
              ) : null}
              {canRegister ? (
                <EventRegistrationButton
                  locale={locale}
                  dict={dict}
                  eventId={event.id}
                  registered={event.isRegistered}
                />
              ) : !session.user ? (
                <Link
                  href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/events/${event.id}`)}`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  {d.registerSignIn}
                </Link>
              ) : event.status !== "published" || !isUpcoming ? (
                <Alert variant="info">{d.registrationClosed}</Alert>
              ) : isFull && !event.isRegistered ? (
                <Alert variant="warning">{d.eventFull}</Alert>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{d.participantsTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {participants.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {d.participantsEmpty}
                </p>
              ) : (
                participants.map((participant) => (
                  <div key={participant.userId} className="flex items-center gap-3">
                    <Avatar
                      name={participant.displayName}
                      src={participant.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {participant.displayName}
                      </p>
                      <p className="truncate text-xs text-[var(--muted-foreground)]">
                        @{participant.username}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{d.mediaTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {media.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              {d.mediaEmpty}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {media.map((item) => {
                const url = signedUrls[item.storagePath];
                return (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[var(--border)]"
                  >
                    {url ? (
                      <img
                        src={url}
                        alt={event.title}
                        className="aspect-[16/9] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[16/9] items-center justify-center bg-[var(--muted)]">
                        <ImageOff className="size-6" aria-hidden="true" />
                      </div>
                    )}
                    {event.isManager ? (
                      <div className="flex justify-end p-2">
                        <DeleteEventMediaButton
                          locale={locale}
                          dict={dict}
                          eventId={event.id}
                          mediaId={item.id}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          {event.isManager ? (
            <div className="border-t border-[var(--border)] pt-4">
              <EventImageUploadForm
                locale={locale}
                dict={dict}
                eventId={event.id}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
