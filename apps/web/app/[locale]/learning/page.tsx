import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Bookmark, GraduationCap, Layers, Plus } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { canAuthorLearning } from "@/lib/learning-auth";
import { fetchCourses, fetchLearningPaths } from "@/lib/learning";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function LearningPage({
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

  const t = dict.learning;
  const [author, paths, courses] = await Promise.all([
    canAuthorLearning(session),
    fetchLearningPaths(session.supabase, 12),
    fetchCourses(session.supabase, null, 12),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      {query.path_deleted ? (
        <Alert variant="success">{t.pathDeletedSuccess}</Alert>
      ) : null}
      {query.course_deleted ? (
        <Alert variant="success">{t.courseDeletedSuccess}</Alert>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <Badge variant="outline">{t.eyebrow}</Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.title}
          </h1>
          <p className="leading-8 text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {session.user ? (
            <Link
              href={`/${locale}/learning/saved`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Bookmark aria-hidden="true" />
              {t.savedLink}
            </Link>
          ) : null}
          {author ? (
            <>
              <Link
                href={`/${locale}/learning/paths/new`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Plus aria-hidden="true" />
                {t.createPath}
              </Link>
              <Link
                href={`/${locale}/learning/courses/new`}
                className={buttonVariants()}
              >
                <Plus aria-hidden="true" />
                {t.createCourse}
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {!author && session.user ? (
        <Alert variant="info">
          <p className="font-semibold">{t.notAuthorTitle}</p>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            {t.notAuthorBody}
          </p>
        </Alert>
      ) : null}

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold">{t.pathsTitle}</h2>
          <p className="text-sm text-[var(--muted-foreground)]">{t.pathsSubtitle}</p>
        </div>
        {paths.rows.length === 0 ? (
          <Card>
            <CardContent className="px-6 py-8 text-center">
              <GraduationCap
                className="mx-auto size-8 text-[var(--muted-foreground)]"
                aria-hidden="true"
              />
              <h3 className="mt-3 font-semibold">{t.pathsEmpty}</h3>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                {t.pathsEmptyBody}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paths.rows.map((path) => (
              <Link key={path.id} href={`/${locale}/learning/paths/${path.id}`}>
                <Card className="h-full transition-colors hover:border-[var(--primary)]">
                  <CardContent className="space-y-3 px-5 py-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{t.statuses[path.status]}</Badge>
                      {path.isManager ? <Badge>{t.path.edit}</Badge> : null}
                    </div>
                    <h3 className="font-display text-lg font-bold">{path.title}</h3>
                    <p className="line-clamp-3 text-sm leading-7 text-[var(--muted-foreground)]">
                      {path.description || t.path.noDescription}
                    </p>
                    <p className="flex flex-wrap gap-3 text-xs text-[var(--muted-foreground)]">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="size-3.5" aria-hidden="true" />
                        {formatNumber(path.courseCount, locale)} {t.courseCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="size-3.5" aria-hidden="true" />
                        {formatNumber(path.lessonCount, locale)} {t.lessonCount}
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold">{t.coursesTitle}</h2>
          <p className="text-sm text-[var(--muted-foreground)]">{t.coursesSubtitle}</p>
        </div>
        {courses.rows.length === 0 ? (
          <Card>
            <CardContent className="px-6 py-8 text-center">
              <BookOpen
                className="mx-auto size-8 text-[var(--muted-foreground)]"
                aria-hidden="true"
              />
              <h3 className="mt-3 font-semibold">{t.coursesEmpty}</h3>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                {t.coursesEmptyBody}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.rows.map((course) => (
              <Link key={course.id} href={`/${locale}/learning/courses/${course.id}`}>
                <Card className="h-full transition-colors hover:border-[var(--primary)]">
                  <CardContent className="space-y-3 px-5 py-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{t.levels[course.level]}</Badge>
                      <Badge variant="secondary">{t.statuses[course.status]}</Badge>
                    </div>
                    <h3 className="font-display text-lg font-bold">{course.title}</h3>
                    <p className="line-clamp-3 text-sm leading-7 text-[var(--muted-foreground)]">
                      {course.description || t.course.noDescription}
                    </p>
                    {course.pathTitle ? (
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {t.course.pathLabel}: {course.pathTitle}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-3 text-xs text-[var(--muted-foreground)]">
                      <span>
                        {formatNumber(course.lessonCount, locale)} {t.lessonCount}
                      </span>
                      <span>
                        {course.ratingAverage !== null
                          ? `${t.rating}: ${course.ratingAverage.toFixed(1)} (${formatNumber(course.ratingCount, locale)})`
                          : t.noRating}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
