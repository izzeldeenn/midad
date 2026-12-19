import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Pencil,
  Users,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@midad/ui";
import { projectIdSchema } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  fetchProjectApplications,
  fetchProjectDetail,
  fetchProjectMembers,
  fetchProjectSkills,
} from "@/lib/collaboration";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import {
  ApplyToProjectForm,
  DeleteProjectButton,
  ReviewApplicationButtons,
} from "@/components/collaboration/project-forms";

export default async function ProjectDetailPage({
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

  const t = dict.collaboration;
  const d = t.detail;
  const statuses = t.statuses as Record<string, string>;
  const parsedId = projectIdSchema.safeParse(id);
  const project = parsedId.success
    ? await fetchProjectDetail(session.supabase, parsedId.data)
    : null;

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Users className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{d.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/collaboration`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {d.backToCollaboration}
        </Link>
      </div>
    );
  }

  const [skills, members] = await Promise.all([
    fetchProjectSkills(session.supabase, project.id),
    fetchProjectMembers(session.supabase, project.id),
  ]);
  const applications = project.isManager
    ? await fetchProjectApplications(session.supabase, project.id)
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <Link
        href={`/${locale}/collaboration`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
        {d.backToCollaboration}
      </Link>

      {query.created ? <Alert variant="success">{t.createdSuccess}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updatedSuccess}</Alert> : null}
      {query.applied || query.accepted || query.rejected ? (
        <Alert variant="success">
          {query.applied
            ? d.applySuccess
            : query.accepted
              ? d.applicationAccepted
              : d.applicationRejected}
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                project.status === "open"
                  ? "success"
                  : project.status === "draft"
                    ? "outline"
                    : "secondary"
              }
            >
              {statuses[project.status] ?? project.status}
            </Badge>
            <Badge variant="outline">
              <Users className="size-3" aria-hidden="true" />
              {formatNumber(project.memberCount, locale)} /{" "}
              {formatNumber(project.maxMembers, locale)} {t.membersCount}
            </Badge>
            <Badge variant="secondary">
              <CalendarClock className="size-3" aria-hidden="true" />
              {project.deadline
                ? formatDate(project.deadline, locale)
                : t.noDeadline}
            </Badge>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {project.title}
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            {t.ownerLabel}: {project.ownerDisplayName} (@{project.ownerUsername})
          </p>
        </div>
        {project.isManager ? (
          <div className="flex flex-wrap items-start gap-2">
            <Link
              href={`/${locale}/collaboration/${project.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              {d.edit}
            </Link>
            <DeleteProjectButton
              locale={locale}
              dict={dict}
              projectId={project.id}
            />
          </div>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{d.descriptionTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-line text-sm leading-8 text-[var(--muted-foreground)]">
            {project.description || d.noDescription}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{d.skillsTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            {skills.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">
                {d.skillsEmpty}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <Badge key={skill.id} variant="outline">
                    {skill.name}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{d.membersTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">
                {d.membersEmpty}
              </p>
            ) : (
              members.map((member) => (
                <div key={member.userId} className="flex items-center gap-3">
                  <Avatar
                    name={member.displayName}
                    src={member.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {member.displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--muted-foreground)]">
                      @{member.username}
                    </p>
                  </div>
                  <Badge
                    variant={member.role === "owner" ? "default" : "secondary"}
                    className="ms-auto"
                  >
                    {member.role === "owner" ? d.ownerBadge : d.memberBadge}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{d.applyTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {project.isManager ? (
            <Alert variant="info">{d.ownerNotice}</Alert>
          ) : project.isMember ? (
            <Alert variant="success">{d.alreadyMember}</Alert>
          ) : project.applicationStatus === "pending" ? (
            <Alert variant="info">{d.appliedPending}</Alert>
          ) : project.applicationStatus === "accepted" ? (
            <Alert variant="success">{d.appliedAccepted}</Alert>
          ) : project.applicationStatus === "rejected" ? (
            <Alert variant="warning">{d.appliedRejected}</Alert>
          ) : project.status !== "open" ? (
            <Alert variant="info">{d.closedNotice}</Alert>
          ) : session.user ? (
            <ApplyToProjectForm
              locale={locale}
              dict={dict}
              projectId={project.id}
            />
          ) : (
            <Link
              href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/collaboration/${project.id}`)}`}
              className={buttonVariants({ variant: "outline" })}
            >
              {d.applySignIn}
            </Link>
          )}
        </CardContent>
      </Card>

      {project.isManager ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{d.applicationsTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {applications.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">
                {d.applicationsEmpty}
              </p>
            ) : (
              applications.map((application) => (
                <div
                  key={application.id}
                  className="space-y-3 rounded-xl border border-[var(--border)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">
                      {d.applicantLabel}: {application.applicantDisplayName} (@
                      {application.applicantUsername})
                    </p>
                    <Badge
                      variant={
                        application.status === "accepted"
                          ? "success"
                          : application.status === "rejected"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {application.status === "accepted"
                        ? d.accept
                        : application.status === "rejected"
                          ? d.reject
                          : d.applicationsTitle}
                    </Badge>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-7">
                    {application.message}
                  </p>
                  {application.status === "pending" ? (
                    <ReviewApplicationButtons
                      locale={locale}
                      dict={dict}
                      projectId={project.id}
                      applicationId={application.id}
                    />
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
