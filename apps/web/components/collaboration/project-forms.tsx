"use client";

import { useActionState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  Textarea,
} from "@midad/ui";
import { MAX_PROJECT_MEMBERS, MAX_PROJECT_MESSAGE_LENGTH } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  applyToProjectAction,
  createProjectAction,
  deleteProjectAction,
  reviewProjectApplicationAction,
  updateProjectAction,
} from "@/modules/collaboration/actions";

export function ProjectForm({
  locale,
  dict,
  mode,
  project,
}: {
  locale: Locale;
  dict: Dictionary;
  mode: "create" | "edit";
  project?: {
    id: string;
    title: string;
    description: string;
    status: string;
    maxMembers: number;
    deadline: string | null;
    skills: string[];
  };
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createProjectAction : updateProjectAction,
    initialFormState,
  );
  const t = dict.collaboration;
  const f = t.fields;
  const statuses = t.statuses as Record<string, string>;
  const availableStatuses =
    mode === "create"
      ? (["draft", "open"] as const)
      : (["draft", "open", "in_progress", "completed", "cancelled"] as const);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      {project ? <input type="hidden" name="projectId" value={project.id} /> : null}
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>{mode === "create" ? t.createTitle : t.editTitle}</CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">
            {mode === "create" ? t.createSubtitle : t.editSubtitle}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={f.title} htmlFor="project-title">
            <Input
              id="project-title"
              name="title"
              defaultValue={project?.title ?? ""}
              placeholder={f.titlePlaceholder}
              maxLength={160}
              required
            />
          </Field>
          <Field label={f.description} htmlFor="project-description">
            <Textarea
              id="project-description"
              name="description"
              defaultValue={project?.description ?? ""}
              placeholder={f.descriptionPlaceholder}
              maxLength={5000}
              rows={6}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={f.status} htmlFor="project-status">
              <Select
                id="project-status"
                name="status"
                defaultValue={project?.status ?? "draft"}
              >
                {availableStatuses.map((status) => (
                  <option key={status} value={status}>
                    {statuses[status] ?? status}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={f.maxMembers} htmlFor="project-max-members" hint={f.maxMembersHint}>
              <Input
                id="project-max-members"
                name="maxMembers"
                type="number"
                min={1}
                max={MAX_PROJECT_MEMBERS}
                defaultValue={project?.maxMembers ?? 10}
                required
              />
            </Field>
          </div>
          <Field label={f.deadline} htmlFor="project-deadline" hint={f.deadlineHint}>
            <Input
              id="project-deadline"
              name="deadline"
              type="date"
              dir="ltr"
              defaultValue={project?.deadline ?? ""}
            />
          </Field>
          <Field label={f.skills} htmlFor="project-skills" hint={f.skillsHint}>
            <Input
              id="project-skills"
              name="skills"
              defaultValue={project?.skills.join(", ") ?? ""}
              placeholder={f.skillsPlaceholder}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? f.submitting : mode === "create" ? f.submitCreate : f.submitEdit}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export function ApplyToProjectForm({
  locale,
  dict,
  projectId,
}: {
  locale: Locale;
  dict: Dictionary;
  projectId: string;
}) {
  const [state, formAction, pending] = useActionState(
    applyToProjectAction,
    initialFormState,
  );
  const d = dict.collaboration.detail;
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="projectId" value={projectId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Field label={d.applyHint} htmlFor="project-application-message">
        <Textarea
          id="project-application-message"
          name="message"
          placeholder={d.applyPlaceholder}
          maxLength={MAX_PROJECT_MESSAGE_LENGTH}
          rows={4}
          required
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? d.applySubmitting : d.applySubmit}
      </Button>
    </form>
  );
}

export function ReviewApplicationButtons({
  locale,
  dict,
  projectId,
  applicationId,
}: {
  locale: Locale;
  dict: Dictionary;
  projectId: string;
  applicationId: string;
}) {
  const d = dict.collaboration.detail;
  return (
    <div className="flex flex-wrap items-start gap-2">
      {(["accept", "reject"] as const).map((decision) => (
        <ReviewButton
          key={decision}
          locale={locale}
          dict={dict}
          projectId={projectId}
          applicationId={applicationId}
          decision={decision}
          label={decision === "accept" ? d.accept : d.reject}
        />
      ))}
    </div>
  );
}

function ReviewButton({
  locale,
  dict,
  projectId,
  applicationId,
  decision,
  label,
}: {
  locale: Locale;
  dict: Dictionary;
  projectId: string;
  applicationId: string;
  decision: "accept" | "reject";
  label: string;
}) {
  const [state, formAction, pending] = useActionState(
    reviewProjectApplicationAction,
    initialFormState,
  );
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="decision" value={decision} />
      <Button
        type="submit"
        size="sm"
        variant={decision === "accept" ? "default" : "destructive"}
        disabled={pending}
      >
        {pending ? dict.collaboration.detail.reviewing : label}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function DeleteProjectButton({
  locale,
  dict,
  projectId,
}: {
  locale: Locale;
  dict: Dictionary;
  projectId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteProjectAction,
    initialFormState,
  );
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(dict.collaboration.detail.deleteConfirm)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="projectId" value={projectId} />
      <Button type="submit" size="sm" variant="destructive" disabled={pending}>
        {dict.collaboration.detail.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}
