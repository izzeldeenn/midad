"use server";

import { revalidatePath } from "next/cache";
import {
  critiqueIdSchema,
  critiqueRequestSchema,
  critiqueSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import type { CritiqueView } from "@/lib/critique";
import { getErrorMessage } from "@/lib/errors";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import {
  dictionaryError,
  formNullableString,
  formString,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

async function resolveActionContext(localeRaw: string): Promise<{
  locale: Locale;
  dict: Dictionary;
}> {
  const locale = isLocale(localeRaw) ? localeRaw : defaultLocale;
  const dict = await getDictionary(locale);
  return { locale, dict };
}

export async function createCritiqueRequestAction(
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
  if (!enforceUserRateLimit("critique:request", session.user.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    critiqueRequestSchema,
    {
      artworkId: formString(formData, "artworkId"),
      focus: formString(formData, "focus"),
      note: formNullableString(formData, "note"),
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { error } = await session.supabase.rpc("create_critique_request", {
    p_artwork_id: parsed.data.artworkId,
    p_focus: parsed.data.focus,
    p_note: parsed.data.note,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "critique_save_failed"),
    };
  }

  revalidatePath(`/${locale}/artworks/${parsed.data.artworkId}`);
  return { status: "success", message: dict.critique.requestCreated };
}

export async function addCritiqueAction(
  formData: FormData,
): Promise<{ ok: true; critique: CritiqueView } | { ok: false; message: string }> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("critique:add", session.user.id, 20, 5 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    critiqueSchema,
    {
      requestId: formString(formData, "requestId"),
      axis: formString(formData, "axis"),
      body: formString(formData, "body"),
    },
    dict,
  );
  if (!parsed.success) {
    return { ok: false, message: parsed.message };
  }

  const { data, error } = await session.supabase.rpc("add_artwork_critique", {
    p_request_id: parsed.data.requestId,
    p_axis: parsed.data.axis,
    p_body: parsed.data.body,
  });

  if (error || !data) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "critique_save_failed"),
    };
  }

  const artworkId = formString(formData, "artworkId");
  if (artworkId) revalidatePath(`/${locale}/artworks/${artworkId}`);

  return {
    ok: true,
    critique: {
      id: String(data),
      requestId: parsed.data.requestId,
      userId: session.user.id,
      axis: parsed.data.axis,
      body: parsed.data.body,
      helpful: false,
      createdAt: new Date().toISOString(),
      author: {
        username: session.profile.username,
        displayName: session.profile.display_name,
        avatarUrl: session.profile.avatar_url,
      },
    },
  };
}

export async function closeCritiqueRequestAction(
  localeRaw: string,
  requestId: string,
  artworkId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { locale, dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("critique:close", session.user.id, 30, 10 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = critiqueIdSchema.safeParse(requestId);
  if (!parsedId.success) {
    return {
      ok: false,
      message: dictionaryError(dict, "critique_request_not_found"),
    };
  }

  const { error } = await session.supabase.rpc("close_critique_request", {
    p_request_id: parsedId.data,
  });

  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "critique_save_failed"),
    };
  }

  if (artworkId) revalidatePath(`/${locale}/artworks/${artworkId}`);
  return { ok: true };
}

export async function deleteCritiqueAction(
  localeRaw: string,
  critiqueId: string,
  artworkId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { locale, dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("critique:delete", session.user.id, 60, 5 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = critiqueIdSchema.safeParse(critiqueId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "critique_not_found") };
  }

  const { error } = await session.supabase.rpc("delete_artwork_critique", {
    p_critique_id: parsedId.data,
  });

  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "critique_delete_failed"),
    };
  }

  if (artworkId) revalidatePath(`/${locale}/artworks/${artworkId}`);
  return { ok: true };
}

export async function toggleCritiqueHelpfulAction(
  localeRaw: string,
  critiqueId: string,
): Promise<{ ok: true; helpful: boolean } | { ok: false; message: string }> {
  const { dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("critique:helpful", session.user.id, 60, 5 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = critiqueIdSchema.safeParse(critiqueId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "critique_not_found") };
  }

  const { data, error } = await session.supabase.rpc("toggle_critique_helpful", {
    p_critique_id: parsedId.data,
  });

  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "critique_helpful_failed"),
    };
  }

  return { ok: true, helpful: Boolean(data) };
}
