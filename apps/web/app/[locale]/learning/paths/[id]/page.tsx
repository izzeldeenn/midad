import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GraduationCap, Pencil, Plus } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { learningPathIdSchema } from "@midad/shared";
import { formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchCourses, fetchLearningPathDetail } from "@/lib/learning";
import { DeleteLearningPathButton } from "@/components/learning/learning-actions";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function LearningPathPage({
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
  const d = t.path;
  const parsedId = learningPathIdSchema.safeParse(id);
  const path = parsedId.success
    ? await fetchLearningPathDetail(session.supabase, parsedId.data)
    : null;

  if (!path) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <GraduationCap className="size-8" aria-hidden="true" />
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

  const courses = await fetchCourses(session.supabase, path.id, 48);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <Link
        href={`/${locale}/learning`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
        {t.title}
      </Link>

      {query.created ? <Alert variant="success">{t.createdSuccess}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updatedSuccess}</Alert> : null}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="outline">{t.statuses[path.status]}</Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {path.title}
          </h1>
          <p className="whitespace-pre-line leading-8 text-[var(--muted-foreground)]">
            {path.description || d.noDescription}
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">
            {formatNumber(path.courseCount, locale)} {t.courseCount} ·{" "}
            {formatNumber(path.lessonCount, locale)} {t.lessonCount}
          </p>
        </div>
        {path.isManager ? (
          <div className="flex flex-wrap items-start gap-2">
            <Link
              href={`/${locale}/learning/paths/${path.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              {d.edit}
            </Link>
            <DeleteLearningPathButton locale={locale} dict={dict} pathId={path.id} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">{d.coursesTitle}</h2>
        {path.isManager ? (
          <Link
            href={`/${locale}/learning/courses/new?pathId=${path.id}`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {d.addCourse}
          </Link>
        ) : null}
      </div>

      {courses.rows.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-8 text-center text-sm text-[var(--muted-foreground)]">
            {d.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.rows.map((course) => (
            <Link key={course.id} href={`/${locale}/learning/courses/${course.id}`}>
              <Card className="h-full transition-colors hover:border-[var(--primary)]">
                <CardContent className="space-y-2 px-5 py-5">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{t.levels[course.level]}</Badge>
                    <Badge variant="secondary">{t.statuses[course.status]}</Badge>
                  </div>
                  <h3 className="font-display text-lg font-bold">{course.title}</h3>
                  <p className="line-clamp-2 text-sm text-[var(--muted-foreground)]">
                    {course.description || t.course.noDescription}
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
