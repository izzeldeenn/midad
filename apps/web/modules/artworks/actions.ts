"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  MAX_ARTWORK_IMAGES,
  artworkIdSchema,
  artworkSchema,
  normalizeTagList,
  parseCommaList,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { processImageFile, removeStorageObjects } from "@/lib/storage";
import {
  dictionaryError,
  formString,
  formStringArray,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

interface ParsedArtworkFields {
  title: string;
  description: string | null;
  categoryId: string;
  year: number | null;
  materials: string | null;
  visibility: "public" | "unlisted" | "private";
  tags: string[];
}

function parseArtworkFields(
  formData: FormData,
  dict: Parameters<typeof dictionaryError>[0],
):
  | { success: true; data: ParsedArtworkFields }
  | { success: false; message: string } {
  const yearRaw = formString(formData, "year").trim();
  if (yearRaw && !/^\d{4}$/.test(yearRaw)) {
    return { success: false, message: dictionaryError(dict, "artwork_year_invalid") };
  }
  const year = yearRaw ? Number(yearRaw) : null;
  const tags = normalizeTagList(parseCommaList(formString(formData, "tags")));

  const parsed = parseWithSchema(
    artworkSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      categoryId: formString(formData, "categoryId"),
      year,
      materials: formString(formData, "materials"),
      visibility: formString(formData, "visibility") || "public",
      tags,
    },
    dict,
  );

  if (!parsed.success) return parsed;
  return { success: true, data: parsed.data };
}

function collectImageFiles(formData: FormData): File[] {
  return formData
    .getAll("images")
    .filter(
      (entry): entry is File =>
        typeof File !== "undefined" && entry instanceof File && entry.size > 0,
    );
}

interface ProcessedUpload {
  buffer: Uint8Array;
  contentType: "image/webp";
  extension: "webp";
}

async function validateNewFiles(
  files: File[],
  dict: Parameters<typeof dictionaryError>[0],
): Promise<
  | { success: true; files: ProcessedUpload[] }
  | { success: false; message: string }
> {
  if (files.length > MAX_ARTWORK_IMAGES) {
    return {
      success: false,
      message: dictionaryError(dict, "artwork_images_max"),
    };
  }

  const processedFiles: ProcessedUpload[] = [];
  for (const file of files) {
    const result = await processImageFile(file, { maxDimension: 2560 });
    if (!result.ok) {
      return {
        success: false,
        message: dictionaryError(dict, result.errorKey),
      };
    }
    processedFiles.push({
      buffer: result.buffer,
      contentType: result.contentType,
      extension: result.extension,
    });
  }
  return { success: true, files: processedFiles };
}

async function uploadValidatedFiles(
  supabase: NonNullable<Awaited<ReturnType<typeof getSession>>["supabase"]>,
  userId: string,
  artworkId: string,
  files: ProcessedUpload[],
  startPosition: number,
): Promise<
  | { success: true; uploaded: Array<{ path: string; position: number }> }
  | { success: false; messageKey: string }
> {
  const uploaded: Array<{ path: string; position: number }> = [];
  for (let index = 0; index < files.length; index += 1) {
    const entry = files[index];
    const path = `${userId}/${artworkId}/${crypto.randomUUID()}.${entry.extension}`;
    const { error } = await supabase.storage
      .from("artworks")
      .upload(path, entry.buffer, {
        contentType: entry.contentType,
        upsert: false,
        cacheControl: "31536000",
      });
    if (error) {
      await removeStorageObjects(
        supabase,
        "artworks",
        uploaded.map((item) => item.path),
      );
      return { success: false, messageKey: "artwork_upload_failed" };
    }
    uploaded.push({ path, position: startPosition + index });
  }
  return { success: true, uploaded };
}

async function syncArtworkTags(
  supabase: NonNullable<Awaited<ReturnType<typeof getSession>>["supabase"]>,
  artworkId: string,
  tagNames: string[],
): Promise<boolean> {
  const { error: deleteError } = await supabase
    .from("artwork_tags")
    .delete()
    .eq("artwork_id", artworkId);
  if (deleteError) return false;
  if (tagNames.length === 0) return true;

  const { error: upsertError } = await supabase
    .from("tags")
    .upsert(
      tagNames.map((name) => ({ name })),
      { onConflict: "name", ignoreDuplicates: true },
    );
  if (upsertError) return false;

  const { data: tagRows, error: selectError } = await supabase
    .from("tags")
    .select("id, name")
    .in("name", tagNames);
  if (selectError || !tagRows) return false;

  const links = (tagRows as Array<{ id: string; name: string }>).map((row) => ({
    artwork_id: artworkId,
    tag_id: row.id,
  }));
  if (links.length === 0) return true;

  const { error: linkError } = await supabase
    .from("artwork_tags")
    .insert(links);
  return !linkError;
}

function revalidateArtworkPaths(
  locale: string,
  username: string | null | undefined,
  artworkId?: string,
) {
  revalidatePath(`/${locale}/settings/artworks`);
  if (username) revalidatePath(`/${locale}/u/${username}`);
  if (artworkId) {
    revalidatePath(`/${locale}/artworks/${artworkId}`);
    revalidatePath(`/${locale}/settings/artworks/${artworkId}/edit`);
  }
}

export async function createArtworkAction(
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
  if (!enforceUserRateLimit("artworks:create", session.user.id, 15, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseArtworkFields(formData, dict);
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const files = collectImageFiles(formData);
  if (files.length === 0) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_media_required"),
    };
  }
  const validatedFiles = await validateNewFiles(files, dict);
  if (!validatedFiles.success) {
    return { status: "error", message: validatedFiles.message };
  }

  const { data: category } = await session.supabase
    .from("artwork_categories")
    .select("id")
    .eq("id", parsed.data.categoryId)
    .maybeSingle();
  if (!category) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_category_invalid"),
    };
  }

  const { data: inserted, error: insertError } = await session.supabase
    .from("artworks")
    .insert({
      user_id: session.user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      category_id: parsed.data.categoryId,
      year: parsed.data.year,
      materials: parsed.data.materials,
      visibility: parsed.data.visibility,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, insertError, "artwork_save_failed"),
    };
  }

  const artworkId = (inserted as { id: string }).id;
  const uploaded = await uploadValidatedFiles(
    session.supabase,
    session.user.id,
    artworkId,
    validatedFiles.files,
    0,
  );
  if (!uploaded.success) {
    await session.supabase
      .from("artworks")
      .delete()
      .eq("id", artworkId)
      .eq("user_id", session.user.id);
    return {
      status: "error",
      message: dictionaryError(dict, uploaded.messageKey),
    };
  }

  const { error: mediaError } = await session.supabase
    .from("artwork_media")
    .insert(
      uploaded.uploaded.map((item) => ({
        artwork_id: artworkId,
        storage_path: item.path,
        position: item.position,
      })),
    );

  if (mediaError) {
    await removeStorageObjects(
      session.supabase,
      "artworks",
      uploaded.uploaded.map((item) => item.path),
    );
    await session.supabase
      .from("artworks")
      .delete()
      .eq("id", artworkId)
      .eq("user_id", session.user.id);
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_save_failed"),
    };
  }

  const tagsSynced = await syncArtworkTags(
    session.supabase,
    artworkId,
    parsed.data.tags,
  );
  if (!tagsSynced) {
    await removeStorageObjects(
      session.supabase,
      "artworks",
      uploaded.uploaded.map((item) => item.path),
    );
    await session.supabase
      .from("artworks")
      .delete()
      .eq("id", artworkId)
      .eq("user_id", session.user.id);
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_save_failed"),
    };
  }

  revalidateArtworkPaths(locale, session.profile.username, artworkId);
  redirect(`/${locale}/settings/artworks?created=1`);
}

export async function updateArtworkAction(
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
  if (!enforceUserRateLimit("artworks:update", session.user.id, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    artworkIdSchema,
    formString(formData, "artworkId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const artworkId = parsedId.data;

  const parsed = parseArtworkFields(formData, dict);
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { data: existing, error: existingError } = await session.supabase
    .from("artworks")
    .select("id, artwork_media(id, storage_path, position)")
    .eq("id", artworkId)
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_not_found"),
    };
  }

  const existingMedia = (
    ((existing as { artwork_media?: unknown }).artwork_media ?? []) as Array<{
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

  const totalCount = keptMedia.length + newFiles.length;
  if (totalCount === 0) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_media_required"),
    };
  }
  if (totalCount > MAX_ARTWORK_IMAGES) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_images_max"),
    };
  }

  const validatedFiles = await validateNewFiles(newFiles, dict);
  if (!validatedFiles.success) {
    return { status: "error", message: validatedFiles.message };
  }

  const startPosition =
    keptMedia.length > 0
      ? Math.max(...keptMedia.map((item) => item.position)) + 1
      : 0;

  const uploaded = await uploadValidatedFiles(
    session.supabase,
    session.user.id,
    artworkId,
    validatedFiles.files,
    startPosition,
  );
  if (!uploaded.success) {
    return {
      status: "error",
      message: dictionaryError(dict, uploaded.messageKey),
    };
  }

  const newPaths = uploaded.success ? uploaded.uploaded.map((item) => item.path) : [];

  const { error: updateError } = await session.supabase
    .from("artworks")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      category_id: parsed.data.categoryId,
      year: parsed.data.year,
      materials: parsed.data.materials,
      visibility: parsed.data.visibility,
    })
    .eq("id", artworkId)
    .eq("user_id", session.user.id);

  if (updateError) {
    await removeStorageObjects(session.supabase, "artworks", newPaths);
    return {
      status: "error",
      message: getErrorMessage(dict, updateError, "artwork_save_failed"),
    };
  }

  if (uploaded.uploaded.length > 0) {
    const { error: mediaError } = await session.supabase
      .from("artwork_media")
      .insert(
        uploaded.uploaded.map((item) => ({
          artwork_id: artworkId,
          storage_path: item.path,
          position: item.position,
        })),
      );
    if (mediaError) {
      await removeStorageObjects(session.supabase, "artworks", newPaths);
      return {
        status: "error",
        message: dictionaryError(dict, "artwork_save_failed"),
      };
    }
  }

  if (removedMedia.length > 0) {
    const { error: deleteMediaError } = await session.supabase
      .from("artwork_media")
      .delete()
      .eq("artwork_id", artworkId)
      .in("id", removedMedia.map((item) => item.id));
    if (deleteMediaError) {
      return {
        status: "error",
        message: dictionaryError(dict, "artwork_save_failed"),
      };
    }
    await removeStorageObjects(
      session.supabase,
      "artworks",
      removedMedia.map((item) => item.storage_path),
    );
  }

  const tagsSynced = await syncArtworkTags(
    session.supabase,
    artworkId,
    parsed.data.tags,
  );
  if (!tagsSynced) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_save_failed"),
    };
  }

  revalidateArtworkPaths(locale, session.profile.username, artworkId);
  redirect(`/${locale}/settings/artworks/${artworkId}/edit?updated=1`);
}

export async function deleteArtworkAction(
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
  if (!enforceUserRateLimit("artworks:delete", session.user.id, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    artworkIdSchema,
    formString(formData, "artworkId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const artworkId = parsedId.data;

  const { data: existing, error: existingError } = await session.supabase
    .from("artworks")
    .select("id, artwork_media(storage_path)")
    .eq("id", artworkId)
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_not_found"),
    };
  }

  const mediaPaths = (
    ((existing as { artwork_media?: unknown }).artwork_media ?? []) as Array<{
      storage_path: string;
    }>
  ).map((item) => item.storage_path);

  const { error: deleteError } = await session.supabase
    .from("artworks")
    .delete()
    .eq("id", artworkId)
    .eq("user_id", session.user.id);

  if (deleteError) {
    return {
      status: "error",
      message: getErrorMessage(dict, deleteError, "artwork_delete_failed"),
    };
  }

  await removeStorageObjects(session.supabase, "artworks", mediaPaths);
  revalidateArtworkPaths(locale, session.profile.username, artworkId);
  redirect(`/${locale}/settings/artworks?deleted=1`);
}
