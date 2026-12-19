import { notFound, redirect } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { EventForm } from "@/components/events/event-forms";
import { SetupNotice } from "@/components/ui/setup-notice";
import { fetchEventUniversities } from "@/lib/events";

export default async function NewEventPage({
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
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/events/new`)}`);
  }
  const universities = await fetchEventUniversities(session.supabase);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {dict.events.createTitle}
      </h1>
      <EventForm
        locale={locale}
        dict={dict}
        universities={universities}
        mode="create"
      />
    </div>
  );
}
