"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  MAX_POST_IMAGES,
  commentIdSchema,
  commentSchema,
  postIdSchema,
  postSchema,
  reportSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { processImageFile, removeStorageObjects } from "@/lib/storage";
import type { CommentView } from "@/lib/community";
import {
  dictionaryError,
  formNullableString,
  formString,
  formStringArray,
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

function collectImageFiles(formData: FormData): File[] {
  return formData
    .getAll("images")
    .filter(
      (entry): entry is File =>
        typeof File !== "undefined" && entry instanceof File && entry.size > 0,
    );
}

interface ProcessedPostImage {
  buffer: Uint8Array;
  contentType: "image/webp";
  extension: "webp";
}

async function processPostImages(
  files: File[],
  dict: Dictionary,
): Promise<
  | { success: true; files: ProcessedPostImage[] }
  | { success: false; message: string }
> {
  if (files.length > MAX_POST_IMAGES) {
    return {
      success: false,
      message: dictionaryError(dict, "post_images_max"),
    };
  }

  const processed: ProcessedPostImage[] = [];
  for (const file of files) {
    const result = await processImageFile(file, { maxDimension: 2048 });
    if (!result.ok) {
      return {
        success: false,
        message: dictionaryError(dict, result.errorKey),
      };
    }
    processed.push({
      buffer: result.buffer,
      contentType: result.contentType,
      extension: result.extension,
    });
  }
  return { success: true, files: processed };
}

type SupabaseSessionClient = NonNullable<
  Awaited<ReturnType<typeof getSession>>["supabase"]
>;

async function uploadPostImages(
  supabase: SupabaseSessionClient,
  userId: string,
  postId: string,
  files: ProcessedPostImage[],
  startPosition: number,
): Promise<
  | { success: true; uploaded: Array<{ path: string; position: number }> }
  | { success: false; messageKey: string }
> {
  const uploaded: Array<{ path: string; position: number }> = [];
  for (let index = 0; index < files.length; index += 1) {
    const entry = files[index];
    if (!entry) continue;
    const path = `${userId}/${postId}/${crypto.randomUUID()}.${entry.extension}`;
    const { error } = await supabase.storage
      .from("posts")
      .upload(path, entry.buffer, {
        contentType: entry.contentType,
        upsert: false,
        cacheControl: "31536000",
      });
    if (error) {
      await removeStorageObjects(
        supabase,
        "posts",
        uploaded.map((item) => item.path),
      );
      return { success: false, messageKey: "post_upload_failed" };
    }
    uploaded.push({ path, position: startPosition + index });
  }
  return { success: true, uploaded };
}

interface ParsedPostFields {
  body: string;
  videoUrl: string | null;
  categoryId: string | null;
  artworkId: string | null;
  visibility: "public" | "unlisted" | "private";
}

async function parsePostFields(
  formData: FormData,
  dict: Dictionary,
  supabase: SupabaseSessionClient,
  userId: string,
): Promise<
  | { success: true; data: ParsedPostFields }
  | { success: false; message: string }
> {
  const categoryId = formNullableString(formData, "categoryId");
  const artworkId = formNullableString(formData, "artworkId");

  const parsed = parseWithSchema(
    postSchema,
    {
      body: formString(formData, "body"),
      videoUrl: formString(formData, "videoUrl"),
      categoryId,
      artworkId,
      visibility: formString(formData, "visibility") || "public",
    },
    dict,
  );
  if (!parsed.success) return parsed;

  if (parsed.data.categoryId) {
    const { data: category } = await supabase
      .from("artwork_categories")
      .select("id")
      .eq("id", parsed.data.categoryId)
      .maybeSingle();
    if (!category) {
      return {
        success: false,
        message: dictionaryError(dict, "post_category_invalid"),
      };
    }
  }

  if (parsed.data.artworkId) {
    const { data: artwork } = await supabase
      .from("artworks")
      .select("id")
      .eq("id", parsed.data.artworkId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!artwork) {
      return {
        success: false,
        message: dictionaryError(dict, "artwork_not_found"),
      };
    }
  }

  return {
    success: true,
    data: {
      body: parsed.data.body,
      videoUrl: parsed.data.videoUrl,
      categoryId: parsed.data.categoryId,
      artworkId: parsed.data.artworkId,
      visibility: parsed.data.visibility,
    },
  };
}

function revalidateCommunityPaths(
  locale: Locale,
  username: string | null | undefined,
  postId?: string,
) {
  revalidatePath(`/${locale}/feed`);
  revalidatePath(`/${locale}/bookmarks`);
  revalidatePath(`/${locale}/search`);
  if (username) revalidatePath(`/${locale}/u/${username}`);
  if (postId) {
    revalidatePath(`/${locale}/feed/${postId}`);
    revalidatePath(`/${locale}/feed/${postId}/edit`);
  }
}

export async function createPostAction(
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
  if (!enforceUserRateLimit("community:create_post", session.user.id, 12, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = await parsePostFields(
    formData,
    dict,
    session.supabase,
    session.user.id,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const files = collectImageFiles(formData);
  if (
    parsed.data.body.length === 0 &&
    files.length === 0 &&
    !parsed.data.videoUrl
  ) {
    return {
      status: "error",
      message: dictionaryError(dict, "post_body_required"),
    };
  }

  const processed = await processPostImages(files, dict);
  if (!processed.success) {
    return { status: "error", message: processed.message };
  }

  const { data: inserted, error: insertError } = await session.supabase
    .from("posts")
    .insert({
      user_id: session.user.id,
      body: parsed.data.body,
      video_url: parsed.data.videoUrl,
      category_id: parsed.data.categoryId,
      artwork_id: parsed.data.artworkId,
      visibility: parsed.data.visibility,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, insertError, "post_save_failed"),
    };
  }

  const postId = (inserted as { id: string }).id;
  const uploaded = await uploadPostImages(
    session.supabase,
    session.user.id,
    postId,
    processed.files,
    0,
  );
  if (!uploaded.success) {
    await session.supabase
      .from("posts")
      .delete()
      .eq("id", postId)
      .eq("user_id", session.user.id);
    return {
      status: "error",
      message: dictionaryError(dict, uploaded.messageKey),
    };
  }

  if (uploaded.uploaded.length > 0) {
    const { error: mediaError } = await session.supabase
      .from("post_media")
      .insert(
        uploaded.uploaded.map((item) => ({
          post_id: postId,
          storage_path: item.path,
          position: item.position,
        })),
      );
    if (mediaError) {
      await removeStorageObjects(
        session.supabase,
        "posts",
        uploaded.uploaded.map((item) => item.path),
      );
      await session.supabase
        .from("posts")
        .delete()
        .eq("id", postId)
        .eq("user_id", session.user.id);
      return {
        status: "error",
        message: dictionaryError(dict, "post_save_failed"),
      };
    }
  }

  revalidateCommunityPaths(locale, session.profile.username, postId);
  redirect(`/${locale}/feed/${postId}?created=1`);
}

export async function updatePostAction(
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
  if (!enforceUserRateLimit("community:update_post", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    postIdSchema,
    formString(formData, "postId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const postId = parsedId.data;

  const parsed = await parsePostFields(
    formData,
    dict,
    session.supabase,
    session.user.id,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { data: existing, error: existingError } = await session.supabase
    .from("posts")
    .select("id, post_media(id, storage_path, position)")
    .eq("id", postId)
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "post_not_found"),
    };
  }

  const existingMedia = (
    ((existing as { post_media?: unknown }).post_media ?? []) as Array<{
      id: string;
      storage_path: string;
      position: number;
    }>
  )
    .slice()
    .sort((a, b) => a.position - b.position);

  const removeIds = new Set(formStringArray(formData, "removeMediaIds"));
  const keptMedia = existingMedia.filter((item) => !removeIds.has(item.id));
  const removedMedia = existingMedia.filter((item) => removeIds.has(item.id));
  const newFiles = collectImageFiles(formData);

  if (
    parsed.data.body.length === 0 &&
    keptMedia.length + newFiles.length === 0 &&
    !parsed.data.videoUrl
  ) {
    return {
      status: "error",
      message: dictionaryError(dict, "post_body_required"),
    };
  }
  if (keptMedia.length + newFiles.length > MAX_POST_IMAGES) {
    return {
      status: "error",
      message: dictionaryError(dict, "post_images_max"),
    };
  }

  const processed = await processPostImages(newFiles, dict);
  if (!processed.success) {
    return { status: "error", message: processed.message };
  }

  const startPosition =
    keptMedia.length > 0
      ? Math.max(...keptMedia.map((item) => item.position)) + 1
      : 0;

  const uploaded = await uploadPostImages(
    session.supabase,
    session.user.id,
    postId,
    processed.files,
    startPosition,
  );
  if (!uploaded.success) {
    return {
      status: "error",
      message: dictionaryError(dict, uploaded.messageKey),
    };
  }
  const newPaths = uploaded.uploaded.map((item) => item.path);

  const { error: updateError } = await session.supabase
    .from("posts")
    .update({
      body: parsed.data.body,
      video_url: parsed.data.videoUrl,
      category_id: parsed.data.categoryId,
      artwork_id: parsed.data.artworkId,
      visibility: parsed.data.visibility,
    })
    .eq("id", postId)
    .eq("user_id", session.user.id);

  if (updateError) {
    await removeStorageObjects(session.supabase, "posts", newPaths);
    return {
      status: "error",
      message: getErrorMessage(dict, updateError, "post_save_failed"),
    };
  }

  if (uploaded.uploaded.length > 0) {
    const { error: mediaError } = await session.supabase
      .from("post_media")
      .insert(
        uploaded.uploaded.map((item) => ({
          post_id: postId,
          storage_path: item.path,
          position: item.position,
        })),
      );
    if (mediaError) {
      await removeStorageObjects(session.supabase, "posts", newPaths);
      return {
        status: "error",
        message: dictionaryError(dict, "post_save_failed"),
      };
    }
  }

  if (removedMedia.length > 0) {
    const { error: deleteMediaError } = await session.supabase
      .from("post_media")
      .delete()
      .eq("post_id", postId)
      .in(
        "id",
        removedMedia.map((item) => item.id),
      );
    if (deleteMediaError) {
      return {
        status: "error",
        message: dictionaryError(dict, "post_save_failed"),
      };
    }
    await removeStorageObjects(
      session.supabase,
      "posts",
      removedMedia.map((item) => item.storage_path),
    );
  }

  revalidateCommunityPaths(locale, session.profile.username, postId);
  redirect(`/${locale}/feed/${postId}?updated=1`);
}

export async function deletePostAction(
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
  if (!enforceUserRateLimit("community:delete_post", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    postIdSchema,
    formString(formData, "postId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const postId = parsedId.data;

  const { data: existing, error: existingError } = await session.supabase
    .from("posts")
    .select("id, post_media(storage_path)")
    .eq("id", postId)
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "post_not_found"),
    };
  }

  const mediaPaths = (
    ((existing as { post_media?: unknown }).post_media ?? []) as Array<{
      storage_path: string;
    }>
  ).map((item) => item.storage_path);

  const { error: deleteError } = await session.supabase
    .from("posts")
    .delete()
    .eq("id", postId)
    .eq("user_id", session.user.id);

  if (deleteError) {
    return {
      status: "error",
      message: getErrorMessage(dict, deleteError, "post_delete_failed"),
    };
  }

  await removeStorageObjects(session.supabase, "posts", mediaPaths);
  revalidateCommunityPaths(locale, session.profile.username, postId);
  redirect(`/${locale}/feed?deleted=1`);
}

export async function togglePostReactionAction(
  localeRaw: string,
  postId: string,
): Promise<
  { ok: true; reacted: boolean; count: number } | { ok: false; message: string }
> {
  const { dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("community:reaction", session.user.id, 120, 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = postIdSchema.safeParse(postId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "post_not_found") };
  }

  const { data, error } = await session.supabase.rpc("toggle_post_reaction", {
    p_post_id: parsedId.data,
  });
  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "reaction_failed"),
    };
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { reacted?: boolean; reaction_count?: number }
    | undefined;
  return {
    ok: true,
    reacted: Boolean(row?.reacted),
    count: Number(row?.reaction_count ?? 0),
  };
}

export async function togglePostBookmarkAction(
  localeRaw: string,
  postId: string,
): Promise<
  { ok: true; bookmarked: boolean } | { ok: false; message: string }
> {
  const { dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("community:bookmark", session.user.id, 120, 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = postIdSchema.safeParse(postId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "post_not_found") };
  }

  const { data, error } = await session.supabase.rpc("toggle_post_bookmark", {
    p_post_id: parsedId.data,
  });
  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "bookmark_failed"),
    };
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { bookmarked?: boolean }
    | undefined;
  return { ok: true, bookmarked: Boolean(row?.bookmarked) };
}

export async function toggleFollowAction(
  localeRaw: string,
  targetUserId: string,
): Promise<
  | { ok: true; following: boolean; followerCount: number }
  | { ok: false; message: string }
> {
  const { dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("community:follow", session.user.id, 60, 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = postIdSchema.safeParse(targetUserId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "profile_not_found") };
  }

  const { data, error } = await session.supabase.rpc("toggle_follow", {
    p_target_user_id: parsedId.data,
  });
  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "follow_failed"),
    };
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { following?: boolean; follower_count?: number }
    | undefined;
  return {
    ok: true,
    following: Boolean(row?.following),
    followerCount: Number(row?.follower_count ?? 0),
  };
}

export async function submitCommentAction(
  formData: FormData,
): Promise<
  | { ok: true; comment: CommentView }
  | { ok: false; message: string }
> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("community:comment", session.user.id, 30, 5 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    commentSchema,
    {
      postId: formString(formData, "postId"),
      body: formString(formData, "body"),
    },
    dict,
  );
  if (!parsed.success) {
    return { ok: false, message: parsed.message };
  }

  const { data, error } = await session.supabase
    .from("comments")
    .insert({
      post_id: parsed.data.postId,
      user_id: session.user.id,
      body: parsed.data.body,
    })
    .select("id, post_id, user_id, body, created_at")
    .single();

  if (error || !data) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "comment_save_failed"),
    };
  }

  const row = data as {
    id: string;
    post_id: string;
    user_id: string;
    body: string;
    created_at: string;
  };

  revalidatePath(`/${locale}/feed/${parsed.data.postId}`);

  return {
    ok: true,
    comment: {
      id: row.id,
      postId: row.post_id,
      userId: row.user_id,
      body: row.body,
      createdAt: row.created_at,
      author: {
        username: session.profile.username,
        displayName: session.profile.display_name,
        avatarUrl: session.profile.avatar_url,
      },
    },
  };
}

export async function deleteCommentAction(
  localeRaw: string,
  commentId: string,
  postId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { locale, dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("community:delete_comment", session.user.id, 60, 5 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = commentIdSchema.safeParse(commentId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "comment_not_found") };
  }

  const { data, error } = await session.supabase
    .from("comments")
    .delete()
    .eq("id", parsedId.data)
    .eq("user_id", session.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "comment_delete_failed"),
    };
  }
  if (!data) {
    return { ok: false, message: dict.errors.not_authorized };
  }

  if (postId) revalidatePath(`/${locale}/feed/${postId}`);
  return { ok: true };
}

export async function reportContentAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("community:report", session.user.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    reportSchema,
    {
      targetType: formString(formData, "targetType"),
      targetId: formString(formData, "targetId"),
      reason: formString(formData, "reason"),
      details: formString(formData, "details"),
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { error } = await session.supabase.from("reports").insert({
    reporter_id: session.user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
    details: parsed.data.details,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "report_save_failed"),
    };
  }

  return {
    status: "success",
    message: dict.community.report.submitted,
  };
}
