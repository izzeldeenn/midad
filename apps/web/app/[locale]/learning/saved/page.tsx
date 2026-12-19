import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Bookmark } from "lucide-react";
import { Badge, Card, CardContent, buttonVariants } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchSavedLessons } from "@/lib/learning";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function SavedLessonsPage({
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
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/learning/saved`)}`,
    );
  }

  const t = dict.learning;
  const saved = await fetchSavedLessons(session.supabase);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold">{t.savedTitle}</h1>
        <p className="text-[var(--muted-foreground)]">{t.savedSubtitle}</p>
      </div>

      {saved.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-10 text-center">
            <Bookmark
              className="mx-auto size-8 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-semibold">{t.savedEmpty}</h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              {t.savedEmptyBody}
            </p>
            <Link
              href={`/${locale}/learning`}
              className={`${buttonVariants({ variant: "outline" })} mt-5`}
            >
              {t.title}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {saved.map((lesson) => (
            <Card key={lesson.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="space-y-1">
                  <Link
                    href={`/${locale}/learning/lessons/${lesson.id}`}
                    className="font-semibold hover:underline"
                  >
                    {lesson.title}
                  </Link>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {lesson.courseTitle}
                    {lesson.pathTitle ? ` · ${lesson.pathTitle}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {lesson.durationMinutes ? (
                    <Badge variant="secondary">
                      {lesson.durationMinutes} {t.lesson.durationMinutes}
                    </Badge>
                  ) : null}
                  <Link
                    href={`/${locale}/learning/lessons/${lesson.id}`}
                    className={buttonVariants({ size: "sm", variant: "outline" })}
                  >
                    {t.lesson.contentTitle}
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
