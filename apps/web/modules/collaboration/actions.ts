"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  projectApplicationReviewSchema,
  projectApplicationSchema,
  projectIdSchema,
  projectSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { fetchProjectDetail } from "@/lib/collaboration";
import { getErrorMessage } from "@/lib/errors";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, type SessionContext } from "@/lib/session";
import {
  dictionaryError,
  formString,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

type SupabaseSessionClient = NonNullable<SessionContext["supabase"]>;

function guardSession(
  session: SessionContext,
  dict: Parameters<typeof dictionaryError>[0],
): { ok: true; supabase: SupabaseSessionClient; userId: string } | { ok: false; message: string } {
  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  return { ok: true, supabase: session.supabase, userId: session.user.id };
}

function parseSkills(raw: string): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const value = part.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(value);
  }
  return list;
}

function revalidateProjects(locale: string, projectId?: string) {
  revalidatePath(`/${locale}/collaboration`);
  if (projectId) {
    revalidatePath(`/${locale}/collaboration/${projectId}`);
    revalidatePath(`/${locale}/collaboration/${projectId}/edit`);
  }
}

export async function createProjectAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("collaboration:create_project", guard.userId, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const maxMembersRaw = formString(formData, "maxMembers").trim();
  const parsed = parseWithSchema(
    projectSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      status: formString(formData, "status") || "draft",
      maxMembers: maxMembersRaw ? Number(maxMembersRaw) : Number.NaN,
      deadline: formString(formData, "deadline"),
      skills: parseSkills(formString(formData, "skills")),
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { data: inserted, error } = await guard.supabase
    .from("projects")
    .insert({
      created_by: guard.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      status: parsed.data.status,
      max_members: parsed.data.maxMembers,
      deadline: parsed.data.deadline,
    })
    .select("id")
    .single();
  if (error || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "project_save_failed"),
    };
  }
  const projectId = (inserted as { id: string }).id;

  if (parsed.data.skills.length > 0) {
    const { error: skillsError } = await guard.supabase.from("project_skills").insert(
      parsed.data.skills.map((name) => ({ project_id: projectId, name })),
    );
    if (skillsError) {
      await guard.supabase.from("projects").delete().eq("id", projectId);
      return {
        status: "error",
        message: getErrorMessage(dict, skillsError, "project_save_failed"),
      };
    }
  }

  revalidateProjects(locale, projectId);
  redirect(`/${locale}/collaboration/${projectId}?created=1`);
}

export async function updateProjectAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("collaboration:update_project", guard.userId, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(projectIdSchema, formString(formData, "projectId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const projectId = parsedId.data;

  const existing = await fetchProjectDetail(guard.supabase, projectId);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "project_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const maxMembersRaw = formString(formData, "maxMembers").trim();
  const parsed = parseWithSchema(
    projectSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      status: formString(formData, "status") || existing.status,
      maxMembers: maxMembersRaw ? Number(maxMembersRaw) : Number.NaN,
      deadline: formString(formData, "deadline"),
      skills: parseSkills(formString(formData, "skills")),
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await guard.supabase
    .from("projects")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      status: parsed.data.status,
      max_members: parsed.data.maxMembers,
      deadline: parsed.data.deadline,
    })
    .eq("id", projectId);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "project_save_failed"),
    };
  }

  const { error: deleteSkillsError } = await guard.supabase
    .from("project_skills")
    .delete()
    .eq("project_id", projectId);
  if (deleteSkillsError) {
    return {
      status: "error",
      message: getErrorMessage(dict, deleteSkillsError, "project_save_failed"),
    };
  }
  if (parsed.data.skills.length > 0) {
    const { error: skillsError } = await guard.supabase.from("project_skills").insert(
      parsed.data.skills.map((name) => ({ project_id: projectId, name })),
    );
    if (skillsError) {
      return {
        status: "error",
        message: getErrorMessage(dict, skillsError, "project_save_failed"),
      };
    }
  }

  revalidateProjects(locale, projectId);
  redirect(`/${locale}/collaboration/${projectId}?updated=1`);
}

export async function deleteProjectAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("collaboration:delete_project", guard.userId, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(projectIdSchema, formString(formData, "projectId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchProjectDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "project_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { error } = await guard.supabase
    .from("projects")
    .delete()
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "project_delete_failed"),
    };
  }
  revalidateProjects(locale, parsedId.data);
  redirect(`/${locale}/collaboration?deleted=1`);
}

export async function applyToProjectAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("collaboration:apply", guard.userId, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    projectApplicationSchema,
    {
      projectId: formString(formData, "projectId"),
      message: formString(formData, "message"),
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await guard.supabase.rpc("apply_to_project", {
    p_project_id: parsed.data.projectId,
    p_message: parsed.data.message,
  });
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "project_apply_failed"),
    };
  }
  revalidateProjects(locale, parsed.data.projectId);
  redirect(`/${locale}/collaboration/${parsed.data.projectId}?applied=1`);
}

export async function reviewProjectApplicationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("collaboration:review", guard.userId, 60, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(projectIdSchema, formString(formData, "projectId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const parsed = parseWithSchema(
    projectApplicationReviewSchema,
    {
      applicationId: formString(formData, "applicationId"),
      decision: formString(formData, "decision"),
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await guard.supabase.rpc("review_project_application", {
    p_application_id: parsed.data.applicationId,
    p_decision: parsed.data.decision,
  });
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "project_review_failed"),
    };
  }
  revalidateProjects(locale, parsedId.data);
  const flag = parsed.data.decision === "accept" ? "accepted=1" : "rejected=1";
  redirect(`/${locale}/collaboration/${parsedId.data}?${flag}`);
}
