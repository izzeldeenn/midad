import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, CheckCircle2, Pencil, Plus, Star } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { courseIdSchema } from "@midad/shared";
import { formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchCourseDetail, fetchCourseLessons } from "@/lib/learning";
import { DeleteCourseButton } from "@/components/learning/learning-actions";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function CourseDetailPage({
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

  const t = dict.learning;
  const d = t.course;
  const parsedId = courseIdSchema.safeParse(id);
  const course = parsedId.success
    ? await fetchCourseDetail(session.supabase, parsedId.data)
    : null;
  if (!course) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <BookOpen className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{d.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/learning`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.title}
        </Link>
      </div>
    );
  }

  const lessons = await fetchCourseLessons(session.supabase, course.id);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={course.pathId ? `/${locale}/learning/paths/${course.pathId}` : `/${locale}/learning`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
          {course.pathTitle ?? t.title}
        </Link>
        {course.isManager ? (
          <Link
            href={`/${locale}/learning/courses/${course.id}/edit`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Pencil aria-hidden="true" />
            {d.edit}
          </Link>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{d.createdTitle}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updatedSuccess}</Alert> : null}
      {query.lesson_deleted ? (
        <Alert variant="success">{t.lessonDeletedSuccess}</Alert>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{t.levels[course.level]}</Badge>
          <Badge variant="outline">{t.statuses[course.status]}</Badge>
          {course.ratingAverage !== null ? (
            <Badge variant="secondary">
              <Star className="size-3" aria-hidden="true" />
              {d.rating}: {course.ratingAverage.toFixed(1)} ({formatNumber(course.ratingCount, locale)})
            </Badge>
          ) : null}
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {course.title}
        </h1>
        <p className="whitespace-pre-line leading-8 text-[var(--muted-foreground)]">
          {course.description || d.noDescription}
        </p>
        <p className="text-xs text-[var(--muted-foreground)]">
          {formatNumber(course.lessonCount, locale)} {t.lessonCount}
        </p>
      </div>

      {course.isManager ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
          <Link
            href={`/${locale}/learning/lessons/new?courseId=${course.id}`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {d.addLesson}
          </Link>
          <DeleteCourseButton locale={locale} dict={dict} courseId={course.id} />
        </div>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold">{d.lessonsTitle}</h2>
        {lessons.length === 0 ? (
          <Card>
            <CardContent className="px-6 py-8 text-center text-sm text-[var(--muted-foreground)]">
              {t.lessonsEmpty}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {lessons.map((lesson) => (
              <Card key={lesson.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/${locale}/learning/lessons/${lesson.id}`}
                        className="font-semibold hover:underline"
                      >
                        {lesson.title}
                      </Link>
                      {lesson.completed ? (
                        <Badge variant="success">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          {t.lesson.completedBadge}
                        </Badge>
                      ) : null}
                      {lesson.bookmarked ? (
                        <Badge variant="secondary">{t.lesson.savedBadge}</Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {lesson.durationMinutes
                        ? `${lesson.durationMinutes} ${t.lesson.durationMinutes}`
                        : ""}
                      {lesson.ratingAverage !== null
                        ? ` · ${t.rating}: ${lesson.ratingAverage.toFixed(1)} (${formatNumber(lesson.ratingCount, locale)})`
                        : ""}
                    </p>
                  </div>
                  <Link
                    href={`/${locale}/learning/lessons/${lesson.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    {t.lesson.contentTitle}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
