import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { canAuthorLearning } from "@/lib/learning-auth";
import { fetchLearningPaths } from "@/lib/learning";
import { CourseForm } from "@/components/learning/learning-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function NewCoursePage({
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
  const rawPathId = Array.isArray(query.pathId) ? query.pathId[0] : query.pathId;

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
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/learning/courses/new`)}`,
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

  const paths = await fetchLearningPaths(session.supabase, 60);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.form.courseCreateTitle}
      </h1>
      <CourseForm
        locale={locale}
        dict={dict}
        mode="create"
        paths={paths.rows.map((path) => ({ id: path.id, title: path.title }))}
        course={
          rawPathId
            ? {
                id: "",
                title: "",
                description: "",
                level: "beginner",
                pathId: rawPathId,
                status: "draft",
                sortOrder: 0,
              }
            : undefined
        }
      />
    </div>
  );
}
