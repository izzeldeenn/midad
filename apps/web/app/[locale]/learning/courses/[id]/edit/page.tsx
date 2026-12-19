import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { courseIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchCourseDetail, fetchLearningPaths } from "@/lib/learning";
import { CourseForm } from "@/components/learning/learning-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function EditCoursePage({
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
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/learning/courses/${id}/edit`)}`,
    );
  }
  const t = dict.learning;
  const parsedId = courseIdSchema.safeParse(id);
  const course = parsedId.success
    ? await fetchCourseDetail(session.supabase, parsedId.data)
    : null;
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
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {t.notManagerTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.notManagerBody}
        </p>
        <Link
          href={`/${locale}/learning/courses/${course.id}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.lesson.backToCourse}
        </Link>
      </div>
    );
  }
  const paths = await fetchLearningPaths(session.supabase, 60);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.form.courseEditTitle}
      </h1>
      <CourseForm
        locale={locale}
        dict={dict}
        mode="edit"
        paths={paths.rows.map((path) => ({ id: path.id, title: path.title }))}
        course={{
          id: course.id,
          title: course.title,
          description: course.description,
          level: course.level,
          pathId: course.pathId,
          status: course.status,
          sortOrder: course.sortOrder,
        }}
      />
    </div>
  );
}
