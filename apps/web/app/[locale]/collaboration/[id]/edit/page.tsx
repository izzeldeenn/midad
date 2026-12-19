import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { projectIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  fetchProjectDetail,
  fetchProjectSkills,
} from "@/lib/collaboration";
import { ProjectForm } from "@/components/collaboration/project-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function EditProjectPage({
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
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/collaboration/${id}/edit`)}`,
    );
  }
  const t = dict.collaboration;
  const parsedId = projectIdSchema.safeParse(id);
  const project = parsedId.success
    ? await fetchProjectDetail(session.supabase, parsedId.data)
    : null;
  if (!project) {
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
  if (!project.isManager) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {dict.errors.not_authorized}
        </h1>
        <Link
          href={`/${locale}/collaboration/${project.id}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.detail.backToCollaboration}
        </Link>
      </div>
    );
  }
  const skills = await fetchProjectSkills(session.supabase, project.id);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t.editTitle}
      </h1>
      <ProjectForm
        locale={locale}
        dict={dict}
        mode="edit"
        project={{
          id: project.id,
          title: project.title,
          description: project.description,
          status: project.status,
          maxMembers: project.maxMembers,
          deadline: project.deadline,
          skills: skills.map((skill) => skill.name),
        }}
      />
    </div>
  );
}
