import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { lessonIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchLessonDetail } from "@/lib/learning";
import { LessonForm } from "@/components/learning/learning-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function EditLessonPage({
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
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/learning/lessons/${id}/edit`)}`,
    );
  }
  const t = dict.learning;
  const parsedId = lessonIdSchema.safeParse(id);
  const lesson = parsedId.success
    ? await fetchLessonDetail(session.supabase, parsedId.data)
    : null;
  if (!lesson) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold">
          {t.lesson.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.lesson.notFoundBody}
        </p>
      </div>
    );
  }
  if (!lesson.isManager) {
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
          href={`/${locale}/learning/lessons/${lesson.id}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.lesson.backToCourse}
        </Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.form.lessonEditTitle}
      </h1>
      <LessonForm
        locale={locale}
        dict={dict}
        mode="edit"
        courseId={lesson.courseId}
        lesson={{
          id: lesson.id,
          title: lesson.title,
          content: lesson.content,
          externalUrl: lesson.externalUrl,
          durationMinutes: lesson.durationMinutes,
          sortOrder: lesson.sortOrder,
        }}
      />
    </div>
  );
}
