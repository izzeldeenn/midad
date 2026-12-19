import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { eventIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchEventDetail, fetchEventUniversities } from "@/lib/events";
import { EventForm } from "@/components/events/event-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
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
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/events/${id}/edit`)}`);
  }
  const t = dict.events;
  const parsedId = eventIdSchema.safeParse(id);
  const event = parsedId.success
    ? await fetchEventDetail(session.supabase, parsedId.data)
    : null;
  if (!event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold">
          {t.detail.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.detail.notFoundBody}
        </p>
      </div>
    );
  }
  if (!event.isManager) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {dict.errors.not_authorized}
        </h1>
        <Link
          href={`/${locale}/events/${event.id}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.detail.backToEvents}
        </Link>
      </div>
    );
  }
  const universities = await fetchEventUniversities(session.supabase);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.editTitle}
      </h1>
      <EventForm
        locale={locale}
        dict={dict}
        universities={universities}
        mode="edit"
        event={{
          id: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          capacity: event.capacity,
          universityId: event.universityId,
          status: event.status,
        }}
      />
    </div>
  );
}
