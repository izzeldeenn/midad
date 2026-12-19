"use server";

import { revalidatePath } from "next/cache";
import { ambassadorIdSchema, ambassadorSchema } from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, isModeratorSession } from "@/lib/session";
import {
  dictionaryError,
  formNullableString,
  formString,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

function revalidateAmbassadorPaths(
  locale: string,
  username?: string | null,
) {
  revalidatePath(`/${locale}/ambassadors`);
  if (username) {
    revalidatePath(`/${locale}/u/${username}`);
  }
}

export async function appointAmbassadorAction(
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
    !enforceUserRateLimit("ambassadors:appoint", session.user.id, 30, 60 * 60_000)
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    ambassadorSchema,
    {
      username: formString(formData, "username"),
      departmentId: formString(formData, "departmentId"),
      bio: formNullableString(formData, "bio"),
      termEnd: formNullableString(formData, "termEnd"),
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const normalizedUsername = parsed.data.username.toLowerCase();
  const { data: profile } = await session.supabase
    .from("profiles")
    .select("id, username")
    .eq("username", normalizedUsername)
    .maybeSingle();

  if (!profile) {
    return {
      status: "error",
      message: dictionaryError(dict, "ambassador_user_not_found"),
    };
  }

  const target = profile as { id: string; username: string };
  const { error } = await session.supabase.rpc("appoint_department_ambassador", {
    p_user_id: target.id,
    p_department_id: parsed.data.departmentId,
    p_bio: parsed.data.bio,
    p_term_end: parsed.data.termEnd,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "ambassador_appoint_failed"),
    };
  }

  revalidateAmbassadorPaths(locale, target.username);
  return { status: "success", message: dict.ambassadors.appointed };
}

export async function removeAmbassadorAction(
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
  if (!isModeratorSession(session)) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  if (
    !enforceUserRateLimit("ambassadors:remove", session.user.id, 60, 60 * 60_000)
  ) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    ambassadorIdSchema,
    formString(formData, "ambassadorId"),
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { data: existing } = await session.supabase
    .from("department_ambassadors")
    .select("id, user_id")
    .eq("id", parsed.data)
    .maybeSingle();

  const { error } = await session.supabase.rpc("remove_department_ambassador", {
    p_ambassador_id: parsed.data,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "ambassador_remove_failed"),
    };
  }

  let username: string | null = null;
  if (existing) {
    const { data: profile } = await session.supabase
      .from("profiles")
      .select("username")
      .eq("id", (existing as { user_id: string }).user_id)
      .maybeSingle();
    username = (profile as { username: string } | null)?.username ?? null;
  }

  revalidateAmbassadorPaths(locale, username);
  return { status: "success", message: dict.ambassadors.removed };
}
