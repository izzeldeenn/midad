"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  MAX_EVENT_IMAGES,
  eventIdSchema,
  eventSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { fetchEventDetail } from "@/lib/events";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, type SessionContext } from "@/lib/session";
import { processImageFile, removeStorageObjects } from "@/lib/storage";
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

function parseCapacity(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  return /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

function collectImageFiles(formData: FormData): File[] {
  return formData
    .getAll("images")
    .filter(
      (entry): entry is File =>
        typeof File !== "undefined" && entry instanceof File && entry.size > 0,
    );
}

async function parseEventFields(
  formData: FormData,
  dict: Parameters<typeof dictionaryError>[0],
  supabase: SupabaseSessionClient,
): Promise<
  | {
      success: true;
      data: {
        title: string;
        description: string;
        location: string;
        startsAt: string;
        endsAt: string | null;
        capacity: number | null;
        universityId: string | null;
        status: "draft" | "published" | "cancelled" | "archived";
      };
    }
  | { success: false; message: string }
> {
  const parsed = parseWithSchema(
    eventSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      location: formString(formData, "location"),
      startsAt: formString(formData, "startsAt"),
      endsAt: formString(formData, "endsAt") || null,
      capacity: parseCapacity(formString(formData, "capacity")),
      universityId: formString(formData, "universityId") || null,
      status: formString(formData, "status") || "draft",
    },
    dict,
  );
  if (!parsed.success) return parsed;

  if (parsed.data.universityId) {
    const { data: university } = await supabase
      .from("universities")
      .select("id")
      .eq("id", parsed.data.universityId)
      .eq("is_active", true)
      .maybeSingle();
    if (!university) {
      return { success: false, message: dictionaryError(dict, "event_university_invalid") };
    }
  }

  return {
    success: true,
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      location: parsed.data.location,
      startsAt: new Date(parsed.data.startsAt).toISOString(),
      endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt).toISOString() : null,
      capacity: parsed.data.capacity,
      universityId: parsed.data.universityId,
      status: parsed.data.status,
    },
  };
}

function revalidateEvents(locale: string, eventId?: string) {
  revalidatePath(`/${locale}/events`);
  if (eventId) {
    revalidatePath(`/${locale}/events/${eventId}`);
    revalidatePath(`/${locale}/events/${eventId}/edit`);
  }
}

export async function createEventAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:create", guard.userId, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }
  const parsed = await parseEventFields(formData, dict, guard.supabase);
  if (!parsed.success) return { status: "error", message: parsed.message };
  const status =
    parsed.data.status === "published" ? "published" : "draft";

  const { data: inserted, error } = await guard.supabase
    .from("events")
    .insert({
      created_by: guard.userId,
      university_id: parsed.data.universityId,
      title: parsed.data.title,
      description: parsed.data.description,
      location: parsed.data.location,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
      capacity: parsed.data.capacity,
      status,
    })
    .select("id")
    .single();
  if (error || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "event_save_failed"),
    };
  }
  const eventId = (inserted as { id: string }).id;
  revalidateEvents(locale, eventId);
  redirect(`/${locale}/events/${eventId}?created=1`);
}

export async function updateEventAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:update", guard.userId, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(eventIdSchema, formString(formData, "eventId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const eventId = parsedId.data;

  const existing = await fetchEventDetail(guard.supabase, eventId);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "event_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const parsed = await parseEventFields(formData, dict, guard.supabase);
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await guard.supabase
    .from("events")
    .update({
      university_id: parsed.data.universityId,
      title: parsed.data.title,
      description: parsed.data.description,
      location: parsed.data.location,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
      capacity: parsed.data.capacity,
      status: parsed.data.status,
    })
    .eq("id", eventId);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "event_save_failed"),
    };
  }
  revalidateEvents(locale, eventId);
  redirect(`/${locale}/events/${eventId}?updated=1`);
}

export async function deleteEventAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:delete", guard.userId, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(eventIdSchema, formString(formData, "eventId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const eventId = parsedId.data;

  const existing = await fetchEventDetail(guard.supabase, eventId);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "event_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { data: mediaRows } = await guard.supabase
    .from("event_media")
    .select("storage_path")
    .eq("event_id", eventId);
  const paths = ((mediaRows ?? []) as Array<{ storage_path: string }>).map(
    (row) => row.storage_path,
  );

  const { error } = await guard.supabase.from("events").delete().eq("id", eventId);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "event_delete_failed"),
    };
  }
  await removeStorageObjects(guard.supabase, "events", paths);
  revalidateEvents(locale, eventId);
  redirect(`/${locale}/events?deleted=1`);
}

export async function uploadEventMediaAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:upload_media", guard.userId, 30, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(eventIdSchema, formString(formData, "eventId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const eventId = parsedId.data;

  const existing = await fetchEventDetail(guard.supabase, eventId);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "event_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const files = collectImageFiles(formData);
  if (files.length === 0) {
    return { status: "error", message: dictionaryError(dict, "image_required") };
  }
  const { data: existingMedia } = await guard.supabase
    .from("event_media")
    .select("id, position")
    .eq("event_id", eventId);
  const mediaRows = (existingMedia ?? []) as Array<{ id: string; position: number }>;
  if (mediaRows.length + files.length > MAX_EVENT_IMAGES) {
    return { status: "error", message: dictionaryError(dict, "event_images_max") };
  }

  const processedFiles: Array<Extract<Awaited<ReturnType<typeof processImageFile>>, { ok: true }>[]> = [];
  const flat: Extract<Awaited<ReturnType<typeof processImageFile>>, { ok: true }>[] = [];
  for (const file of files) {
    const result = await processImageFile(file, { maxDimension: 2200 });
    if (!result.ok) {
      return { status: "error", message: dictionaryError(dict, result.errorKey) };
    }
    flat.push(result);
    processedFiles.push([result]);
  }
  void processedFiles;

  const uploaded: string[] = [];
  let nextPosition = mediaRows.reduce((max, row) => Math.max(max, row.position), -1) + 1;
  for (let i = 0; i < flat.length; i += 1) {
    const path = `${guard.userId}/${eventId}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await guard.supabase.storage
      .from("events")
      .upload(path, flat[i].buffer, {
        contentType: flat[i].contentType,
        upsert: false,
        cacheControl: "31536000",
      });
    if (uploadError) {
      await removeStorageObjects(guard.supabase, "events", uploaded);
      return { status: "error", message: dictionaryError(dict, "event_upload_failed") };
    }
    uploaded.push(path);
    const { error: mediaError } = await guard.supabase.from("event_media").insert({
      event_id: eventId,
      storage_path: path,
      position: nextPosition,
    });
    nextPosition += 1;
    if (mediaError) {
      await removeStorageObjects(guard.supabase, "events", uploaded);
      return {
        status: "error",
        message: getErrorMessage(dict, mediaError, "event_media_save_failed"),
      };
    }
  }
  revalidateEvents(locale, eventId);
  return { status: "success", message: dict.events.mediaAdded };
}

export async function deleteEventMediaAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:delete_media", guard.userId, 60, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedEvent = parseWithSchema(eventIdSchema, formString(formData, "eventId"), dict);
  const parsedMedia = parseWithSchema(eventIdSchema, formString(formData, "mediaId"), dict);
  if (!parsedEvent.success) return { status: "error", message: parsedEvent.message };
  if (!parsedMedia.success) return { status: "error", message: parsedMedia.message };

  const existing = await fetchEventDetail(guard.supabase, parsedEvent.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "event_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  const { data: media, error: fetchError } = await guard.supabase
    .from("event_media")
    .select("id, storage_path")
    .eq("id", parsedMedia.data)
    .eq("event_id", parsedEvent.data)
    .maybeSingle();
  if (fetchError || !media) {
    return { status: "error", message: dictionaryError(dict, "event_not_found") };
  }
  const storagePath = (media as { storage_path: string }).storage_path;
  const { error } = await guard.supabase
    .from("event_media")
    .delete()
    .eq("id", parsedMedia.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "event_media_delete_failed"),
    };
  }
  await removeStorageObjects(guard.supabase, "events", [storagePath]);
  revalidateEvents(locale, parsedEvent.data);
  return { status: "success", message: dict.events.mediaDeleted };
}

export async function registerForEventAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:register", guard.userId, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }
  const parsedId = parseWithSchema(eventIdSchema, formString(formData, "eventId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const { error } = await guard.supabase.rpc("register_for_event", {
    p_event_id: parsedId.data,
  });
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "event_registration_failed"),
    };
  }
  revalidateEvents(locale, parsedId.data);
  redirect(`/${locale}/events/${parsedId.data}?registered=1`);
}

export async function cancelEventRegistrationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("events:cancel_registration", guard.userId, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }
  const parsedId = parseWithSchema(eventIdSchema, formString(formData, "eventId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const { error } = await guard.supabase.rpc("cancel_event_registration", {
    p_event_id: parsedId.data,
  });
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "event_registration_cancel_failed"),
    };
  }
  revalidateEvents(locale, parsedId.data);
  redirect(`/${locale}/events/${parsedId.data}?cancelled=1`);
}
