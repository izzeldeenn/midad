import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { courseIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { canAuthorLearning } from "@/lib/learning-auth";
import { fetchCourseDetail } from "@/lib/learning";
import { LessonForm } from "@/components/learning/learning-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function NewLessonPage({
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
  const rawCourseId = Array.isArray(query.courseId)
    ? query.courseId[0]
    : query.courseId;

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
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/learning/lessons/new`)}`,
    );
  }
  const t = dict.learning;
  if (!(await canAuthorLearning(session))) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{t.notAuthorTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{t.notAuthorBody}</p>
      </div>
    );
  }

  const parsedCourse = rawCourseId ? courseIdSchema.safeParse(rawCourseId) : null;
  if (!parsedCourse || !parsedCourse.success) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold">
          {t.course.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.course.notFoundBody}
        </p>
      </div>
    );
  }
  const course = await fetchCourseDetail(session.supabase, parsedCourse.data);
  if (!course) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold">
          {t.course.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.course.notFoundBody}
        </p>
      </div>
    );
  }
  if (!course.isManager) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold">{t.notManagerTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{t.notManagerBody}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.form.lessonCreateTitle}
      </h1>
      <p className="text-[var(--muted-foreground)]">{course.title}</p>
      <LessonForm locale={locale} dict={dict} mode="create" courseId={course.id} />
    </div>
  );
}
