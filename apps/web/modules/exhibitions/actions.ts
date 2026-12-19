"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  exhibitionArtworkSchema,
  exhibitionIdSchema,
  exhibitionSchema,
  exhibitionStatusSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { fetchExhibitionDetail } from "@/lib/exhibitions";
import { getErrorMessage } from "@/lib/errors";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, isAdminSession, isModeratorSession } from "@/lib/session";
import {
  dictionaryError,
  formNullableString,
  formString,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

type SupabaseSessionClient = NonNullable<
  Awaited<ReturnType<typeof getSession>>["supabase"]
>;

interface ParsedExhibitionFields {
  title: string;
  description: string;
  curatorNote: string | null;
  universityId: string | null;
  startsAt: string | null;
  endsAt: string | null;
}

async function parseExhibitionFields(
  formData: FormData,
  dict: Awaited<ReturnType<typeof getActionContext>>["dict"],
  supabase: SupabaseSessionClient,
): Promise<
  | { success: true; data: ParsedExhibitionFields }
  | { success: false; message: string }
> {
  const parsed = parseWithSchema(
    exhibitionSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      curatorNote: formNullableString(formData, "curatorNote"),
      universityId: formNullableString(formData, "universityId"),
      startsAt: formNullableString(formData, "startsAt"),
      endsAt: formNullableString(formData, "endsAt"),
    },
    dict,
  );
  if (!parsed.success) return parsed;

  if (parsed.data.universityId) {
    const { data: university } = await supabase
      .from("universities")
      .select("id")
      .eq("id", parsed.data.universityId)
      .maybeSingle();
    if (!university) {
      return {
        success: false,
        message: dictionaryError(dict, "invalid_input"),
      };
    }
  }

  return {
    success: true,
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      curatorNote: parsed.data.curatorNote,
      universityId: parsed.data.universityId,
      startsAt: parsed.data.startsAt
        ? new Date(parsed.data.startsAt).toISOString()
        : null,
      endsAt: parsed.data.endsAt
        ? new Date(parsed.data.endsAt).toISOString()
        : null,
    },
  };
}

function hasGlobalStaffRole(
  session: Awaited<ReturnType<typeof getSession>>,
): boolean {
  return session.roles.some((role) =>
    ["administrator", "global_moderator"].includes(role.slug),
  );
}

function canModerateExhibitionScope(
  session: Awaited<ReturnType<typeof getSession>>,
  universityId: string | null,
): boolean {
  if (hasGlobalStaffRole(session)) return true;
  if (!universityId) return false;
  return session.roles.some(
    (role) =>
      role.slug === "university_moderator" &&
      role.universityId === universityId,
  );
}

function revalidateExhibitionPaths(locale: string, exhibitionId?: string) {
  revalidatePath(`/${locale}/exhibitions`);
  if (exhibitionId) {
    revalidatePath(`/${locale}/exhibitions/${exhibitionId}`);
    revalidatePath(`/${locale}/exhibitions/${exhibitionId}/edit`);
  }
}

export async function createExhibitionAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!isModeratorSession(session)) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  if (
    !enforceUserRateLimit("exhibitions:create", session.user.id, 10, 60 * 60_000)
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = await parseExhibitionFields(
    formData,
    dict,
    session.supabase,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (!canModerateExhibitionScope(session, parsed.data.universityId)) {
    return {
      status: "error",
      message: dictionaryError(dict, "exhibition_scope_not_allowed"),
    };
  }

  const { data: inserted, error } = await session.supabase
    .from("exhibitions")
    .insert({
      created_by: session.user.id,
      university_id: parsed.data.universityId,
      title: parsed.data.title,
      description: parsed.data.description,
      curator_note: parsed.data.curatorNote,
      status: "draft",
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "exhibition_save_failed"),
    };
  }

  const exhibitionId = (inserted as { id: string }).id;
  revalidateExhibitionPaths(locale, exhibitionId);
  redirect(`/${locale}/exhibitions/${exhibitionId}?created=1`);
}

export async function updateExhibitionAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (
    !enforceUserRateLimit("exhibitions:update", session.user.id, 30, 10 * 60_000)
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    exhibitionIdSchema,
    formString(formData, "exhibitionId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const exhibitionId = parsedId.data;

  const existing = await fetchExhibitionDetail(session.supabase, exhibitionId);
  if (!existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "exhibition_not_found"),
    };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const parsed = await parseExhibitionFields(
    formData,
    dict,
    session.supabase,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (
    parsed.data.universityId !== existing.universityId &&
    !canModerateExhibitionScope(session, parsed.data.universityId)
  ) {
    return {
      status: "error",
      message: dictionaryError(dict, "exhibition_scope_not_allowed"),
    };
  }

  const { error } = await session.supabase
    .from("exhibitions")
    .update({
      university_id: parsed.data.universityId,
      title: parsed.data.title,
      description: parsed.data.description,
      curator_note: parsed.data.curatorNote,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
    })
    .eq("id", exhibitionId);

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "exhibition_save_failed"),
    };
  }

  revalidateExhibitionPaths(locale, exhibitionId);
  redirect(`/${locale}/exhibitions/${exhibitionId}?updated=1`);
}

export async function deleteExhibitionAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (
    !enforceUserRateLimit("exhibitions:delete", session.user.id, 10, 60 * 60_000)
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    exhibitionIdSchema,
    formString(formData, "exhibitionId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const exhibitionId = parsedId.data;

  const existing = await fetchExhibitionDetail(session.supabase, exhibitionId);
  if (!existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "exhibition_not_found"),
    };
  }

  const canDelete =
    (existing.createdBy === session.user.id && existing.status === "draft") ||
    isAdminSession(session);
  if (!canDelete) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { error } = await session.supabase
    .from("exhibitions")
    .delete()
    .eq("id", exhibitionId);

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "exhibition_delete_failed"),
    };
  }

  revalidateExhibitionPaths(locale, exhibitionId);
  redirect(`/${locale}/exhibitions?deleted=1`);
}

export async function setExhibitionStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (
    !enforceUserRateLimit("exhibitions:status", session.user.id, 30, 10 * 60_000)
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    exhibitionIdSchema,
    formString(formData, "exhibitionId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const parsedStatus = exhibitionStatusSchema.safeParse(
    formString(formData, "status"),
  );
  if (!parsedStatus.success) {
    return {
      status: "error",
      message: dictionaryError(dict, "exhibition_invalid_transition"),
    };
  }

  const { error } = await session.supabase.rpc("set_exhibition_status", {
    p_exhibition_id: parsedId.data,
    p_status: parsedStatus.data,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "exhibition_invalid_transition"),
    };
  }

  revalidateExhibitionPaths(locale, parsedId.data);
  redirect(`/${locale}/exhibitions/${parsedId.data}?managed=1`);
}

export async function addExhibitionArtworkAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (
    !enforceUserRateLimit(
      "exhibitions:add_artwork",
      session.user.id,
      60,
      10 * 60_000,
    )
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    exhibitionArtworkSchema,
    {
      exhibitionId: formString(formData, "exhibitionId"),
      artworkId: formString(formData, "artworkId"),
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { error } = await session.supabase.rpc("add_exhibition_artwork", {
    p_exhibition_id: parsed.data.exhibitionId,
    p_artwork_id: parsed.data.artworkId,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "exhibition_artwork_failed"),
    };
  }

  revalidateExhibitionPaths(locale, parsed.data.exhibitionId);
  redirect(`/${locale}/exhibitions/${parsed.data.exhibitionId}?artwork_added=1`);
}

export async function removeExhibitionArtworkAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (
    !enforceUserRateLimit(
      "exhibitions:remove_artwork",
      session.user.id,
      60,
      10 * 60_000,
    )
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    exhibitionArtworkSchema,
    {
      exhibitionId: formString(formData, "exhibitionId"),
      artworkId: formString(formData, "artworkId"),
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { error } = await session.supabase.rpc("remove_exhibition_artwork", {
    p_exhibition_id: parsed.data.exhibitionId,
    p_artwork_id: parsed.data.artworkId,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "exhibition_artwork_failed"),
    };
  }

  revalidateExhibitionPaths(locale, parsed.data.exhibitionId);
  redirect(
    `/${locale}/exhibitions/${parsed.data.exhibitionId}?artwork_removed=1`,
  );
}
