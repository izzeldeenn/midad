"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  courseIdSchema,
  courseSchema,
  learningPathIdSchema,
  learningPathSchema,
  lessonIdSchema,
  lessonRatingSchema,
  lessonSchema,
  resourceIdSchema,
  resourceSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { dictionaryError, formString, parseWithSchema, type FormState } from "@/lib/validation";
import { getErrorMessage } from "@/lib/errors";
import {
  fetchCourseDetail,
  fetchLearningPathDetail,
  fetchLessonDetail,
  fetchLessonResources,
} from "@/lib/learning";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, isModeratorSession, type SessionContext } from "@/lib/session";
import {
  processLearningFile,
  removeStorageObjects,
} from "@/lib/storage";

type SupabaseSessionClient = NonNullable<SessionContext["supabase"]>;

async function canAuthorLearning(session: SessionContext): Promise<boolean> {
  if (
    session.roles.some((role) =>
      ["educator", "administrator", "global_moderator", "university_moderator"].includes(
        role.slug,
      ),
    )
  ) {
    return true;
  }
  if (!session.supabase || !session.user) return false;
  const { data } = await session.supabase
    .from("memberships")
    .select("id")
    .eq("user_id", session.user.id)
    .eq("type", "educator")
    .maybeSingle();
  return Boolean(data);
}

function parseOptionalInteger(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  if (!/^\d+$/.test(value)) return Number.NaN;
  return Number(value);
}

function revalidateLearningPaths(locale: string, extra?: string[]) {
  revalidatePath(`/${locale}/learning`);
  revalidatePath(`/${locale}/learning/saved`);
  revalidatePath(`/${locale}/bookmarks`);
  for (const path of extra ?? []) revalidatePath(path);
}

function baseContextGuards(
  session: SessionContext,
  dict: Parameters<typeof dictionaryError>[0],
  authOnly = false,
):
  | { ok: true; supabase: SupabaseSessionClient }
  | { ok: false; message: string } {
  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!authOnly && !isModeratorSession(session)) {
    // Author role check is done asynchronously by callers; this branch is unused.
  }
  return { ok: true, supabase: session.supabase };
}

// Learning paths ---------------------------------------------------------------

export async function createLearningPathAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!(await canAuthorLearning(session))) {
    return { status: "error", message: dictionaryError(dict, "learning_not_authorized") };
  }
  if (!enforceUserRateLimit("learning:create_path", session.user!.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    learningPathSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      status: formString(formData, "status") || "draft",
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { data, error } = await guard.supabase
    .from("learning_paths")
    .insert({
      created_by: session.user!.id,
      title: parsed.data.title,
      description: parsed.data.description,
      status: parsed.data.status,
    })
    .select("id")
    .single();
  if (error || !data) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_save_failed"),
    };
  }
  const pathId = (data as { id: string }).id;
  revalidateLearningPaths(locale, [`/${locale}/learning/paths/${pathId}`]);
  redirect(`/${locale}/learning/paths/${pathId}?created=1`);
}

export async function updateLearningPathAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:update_path", session.user!.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    learningPathIdSchema,
    formString(formData, "pathId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchLearningPathDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "learning_path_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const parsed = parseWithSchema(
    learningPathSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      status: formString(formData, "status") || existing.status,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await guard.supabase
    .from("learning_paths")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      status: parsed.data.status,
    })
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_save_failed"),
    };
  }
  revalidateLearningPaths(locale, [`/${locale}/learning/paths/${parsedId.data}`]);
  redirect(`/${locale}/learning/paths/${parsedId.data}?updated=1`);
}

export async function deleteLearningPathAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:delete_path", session.user!.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }
  const parsedId = parseWithSchema(
    learningPathIdSchema,
    formString(formData, "pathId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchLearningPathDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "learning_path_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  const { error } = await guard.supabase
    .from("learning_paths")
    .delete()
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_delete_failed"),
    };
  }
  revalidateLearningPaths(locale);
  redirect(`/${locale}/learning?path_deleted=1`);
}

// Courses -----------------------------------------------------------------------

export async function createCourseAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!(await canAuthorLearning(session))) {
    return { status: "error", message: dictionaryError(dict, "learning_not_authorized") };
  }
  if (!enforceUserRateLimit("learning:create_course", session.user!.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const sortOrderRaw = parseOptionalInteger(formString(formData, "sortOrder"));
  const parsed = parseWithSchema(
    courseSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      level: formString(formData, "level") || "beginner",
      pathId: formString(formData, "pathId") || null,
      status: formString(formData, "status") || "draft",
      sortOrder: sortOrderRaw ?? 0,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  if (parsed.data.pathId) {
    const path = await fetchLearningPathDetail(guard.supabase, parsed.data.pathId);
    if (!path || !path.isManager) {
      return { status: "error", message: dictionaryError(dict, "course_path_invalid") };
    }
  }

  const { data, error } = await guard.supabase
    .from("courses")
    .insert({
      path_id: parsed.data.pathId,
      created_by: session.user!.id,
      title: parsed.data.title,
      description: parsed.data.description,
      level: parsed.data.level,
      status: parsed.data.status,
      sort_order: parsed.data.sortOrder,
    })
    .select("id")
    .single();
  if (error || !data) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_save_failed"),
    };
  }
  const courseId = (data as { id: string }).id;
  revalidateLearningPaths(locale, [
    `/${locale}/learning/courses/${courseId}`,
    ...(parsed.data.pathId ? [`/${locale}/learning/paths/${parsed.data.pathId}`] : []),
  ]);
  redirect(`/${locale}/learning/courses/${courseId}?created=1`);
}

export async function updateCourseAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:update_course", session.user!.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    courseIdSchema,
    formString(formData, "courseId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchCourseDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "course_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const sortOrderRaw = parseOptionalInteger(formString(formData, "sortOrder"));
  const parsed = parseWithSchema(
    courseSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      level: formString(formData, "level") || existing.level,
      pathId: formString(formData, "pathId") || null,
      status: formString(formData, "status") || existing.status,
      sortOrder: sortOrderRaw ?? existing.sortOrder,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  if (parsed.data.pathId) {
    const path = await fetchLearningPathDetail(guard.supabase, parsed.data.pathId);
    if (!path || !path.isManager) {
      return { status: "error", message: dictionaryError(dict, "course_path_invalid") };
    }
  }

  const { error } = await guard.supabase
    .from("courses")
    .update({
      path_id: parsed.data.pathId,
      title: parsed.data.title,
      description: parsed.data.description,
      level: parsed.data.level,
      status: parsed.data.status,
      sort_order: parsed.data.sortOrder,
    })
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_save_failed"),
    };
  }
  revalidateLearningPaths(locale, [
    `/${locale}/learning/courses/${parsedId.data}`,
    `/${locale}/learning/courses/${parsedId.data}/edit`,
    ...(existing.pathId ? [`/${locale}/learning/paths/${existing.pathId}`] : []),
    ...(parsed.data.pathId ? [`/${locale}/learning/paths/${parsed.data.pathId}`] : []),
  ]);
  redirect(`/${locale}/learning/courses/${parsedId.data}?updated=1`);
}

export async function deleteCourseAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:delete_course", session.user!.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    courseIdSchema,
    formString(formData, "courseId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchCourseDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "course_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { data: resourceRows } = await guard.supabase
    .from("resources")
    .select("storage_path, lessons!inner(course_id)")
    .eq("lessons.course_id", parsedId.data);
  const paths = ((resourceRows ?? []) as Array<{ storage_path: string | null }>)
    .map((item) => item.storage_path)
    .filter((path): path is string => Boolean(path));

  const { error } = await guard.supabase
    .from("courses")
    .delete()
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_delete_failed"),
    };
  }
  await removeStorageObjects(guard.supabase, "learning", paths);
  revalidateLearningPaths(locale, [`/${locale}/learning/courses/${parsedId.data}`]);
  redirect(`/${locale}/learning?course_deleted=1`);
}

// Lessons -----------------------------------------------------------------------

export async function createLessonAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!(await canAuthorLearning(session))) {
    return { status: "error", message: dictionaryError(dict, "learning_not_authorized") };
  }
  if (!enforceUserRateLimit("learning:create_lesson", session.user!.id, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const durationRaw = parseOptionalInteger(formString(formData, "durationMinutes"));
  const sortRaw = parseOptionalInteger(formString(formData, "sortOrder"));
  const parsed = parseWithSchema(
    lessonSchema,
    {
      courseId: formString(formData, "courseId"),
      title: formString(formData, "title"),
      content: formString(formData, "content"),
      externalUrl: formString(formData, "externalUrl") || null,
      durationMinutes:
        durationRaw === null ? null : Number.isNaN(durationRaw) ? 0 : durationRaw,
      sortOrder: sortRaw ?? 0,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const course = await fetchCourseDetail(guard.supabase, parsed.data.courseId);
  if (!course) {
    return { status: "error", message: dictionaryError(dict, "course_not_found") };
  }
  if (!course.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { data, error } = await guard.supabase
    .from("lessons")
    .insert({
      course_id: parsed.data.courseId,
      created_by: session.user!.id,
      title: parsed.data.title,
      content: parsed.data.content,
      external_url: parsed.data.externalUrl,
      duration_minutes: parsed.data.durationMinutes,
      sort_order: parsed.data.sortOrder,
    })
    .select("id")
    .single();
  if (error || !data) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_save_failed"),
    };
  }
  const lessonId = (data as { id: string }).id;
  revalidateLearningPaths(locale, [
    `/${locale}/learning/courses/${parsed.data.courseId}`,
    `/${locale}/learning/lessons/${lessonId}`,
  ]);
  redirect(`/${locale}/learning/lessons/${lessonId}?created=1`);
}

export async function updateLessonAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:update_lesson", session.user!.id, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    lessonIdSchema,
    formString(formData, "lessonId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchLessonDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "lesson_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const durationRaw = parseOptionalInteger(formString(formData, "durationMinutes"));
  const sortRaw = parseOptionalInteger(formString(formData, "sortOrder"));
  const parsed = parseWithSchema(
    lessonSchema,
    {
      courseId: formString(formData, "courseId") || existing.courseId,
      title: formString(formData, "title"),
      content: formString(formData, "content"),
      externalUrl: formString(formData, "externalUrl") || null,
      durationMinutes:
        durationRaw === null ? null : Number.isNaN(durationRaw) ? 0 : durationRaw,
      sortOrder: sortRaw ?? existing.sortOrder,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await guard.supabase
    .from("lessons")
    .update({
      title: parsed.data.title,
      content: parsed.data.content,
      external_url: parsed.data.externalUrl,
      duration_minutes: parsed.data.durationMinutes,
      sort_order: parsed.data.sortOrder,
    })
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_save_failed"),
    };
  }
  revalidateLearningPaths(locale, [
    `/${locale}/learning/courses/${existing.courseId}`,
    `/${locale}/learning/lessons/${parsedId.data}`,
    `/${locale}/learning/lessons/${parsedId.data}/edit`,
  ]);
  redirect(`/${locale}/learning/lessons/${parsedId.data}?updated=1`);
}

export async function deleteLessonAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:delete_lesson", session.user!.id, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    lessonIdSchema,
    formString(formData, "lessonId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };

  const existing = await fetchLessonDetail(guard.supabase, parsedId.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "lesson_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const resources = await fetchLessonResources(guard.supabase, parsedId.data);
  const filePaths = resources
    .map((item) => item.storagePath)
    .filter((path): path is string => Boolean(path));

  const { error } = await guard.supabase
    .from("lessons")
    .delete()
    .eq("id", parsedId.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "learning_delete_failed"),
    };
  }
  await removeStorageObjects(guard.supabase, "learning", filePaths);
  revalidateLearningPaths(locale, [
    `/${locale}/learning/courses/${existing.courseId}`,
    `/${locale}/learning/lessons/${parsedId.data}`,
  ]);
  redirect(`/${locale}/learning/courses/${existing.courseId}?lesson_deleted=1`);
}

// Resources ---------------------------------------------------------------------

export async function addLessonResourceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:add_resource", session.user!.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    resourceSchema,
    {
      lessonId: formString(formData, "lessonId"),
      title: formString(formData, "title"),
      url: formString(formData, "url") || null,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const lesson = await fetchLessonDetail(guard.supabase, parsed.data.lessonId);
  if (!lesson) {
    return { status: "error", message: dictionaryError(dict, "lesson_not_found") };
  }
  if (!lesson.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const fileEntry = formData.get("file");
  const hasFile =
    typeof File !== "undefined" && fileEntry instanceof File && fileEntry.size > 0;
  if (!parsed.data.url && !hasFile) {
    return {
      status: "error",
      message: dictionaryError(dict, "resource_target_required"),
    };
  }

  let storagePath: string | null = null;
  if (hasFile) {
    const processed = await processLearningFile(fileEntry);
    if (!processed.ok) {
      return {
        status: "error",
        message: dictionaryError(dict, processed.errorKey),
      };
    }
    storagePath = `${session.user!.id}/${parsed.data.lessonId}/${crypto.randomUUID()}.${processed.file.extension}`;
    const { error: uploadError } = await guard.supabase.storage
      .from("learning")
      .upload(storagePath, processed.file.buffer, {
        contentType: processed.file.contentType,
        upsert: false,
        cacheControl: "31536000",
      });
    if (uploadError) {
      return {
        status: "error",
        message: dictionaryError(dict, "lesson_storage_failed"),
      };
    }
  }

  const { error } = await guard.supabase.from("resources").insert({
    lesson_id: parsed.data.lessonId,
    created_by: session.user!.id,
    title: parsed.data.title,
    url: parsed.data.url,
    storage_path: storagePath,
  });
  if (error) {
    if (storagePath) {
      await removeStorageObjects(guard.supabase, "learning", [storagePath]);
    }
    return {
      status: "error",
      message: getErrorMessage(dict, error, "resource_save_failed"),
    };
  }

  revalidateLearningPaths(locale, [
    `/${locale}/learning/lessons/${parsed.data.lessonId}`,
    `/${locale}/learning/courses/${lesson.courseId}`,
  ]);
  redirect(`/${locale}/learning/lessons/${parsed.data.lessonId}?resource_added=1`);
}

export async function deleteLessonResourceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = baseContextGuards(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("learning:delete_resource", session.user!.id, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    resourceIdSchema,
    formString(formData, "resourceId"),
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { data: resource, error: resourceError } = await guard.supabase
    .from("resources")
    .select("id, lesson_id, storage_path")
    .eq("id", parsed.data)
    .maybeSingle();
  if (resourceError || !resource) {
    return { status: "error", message: dictionaryError(dict, "resource_not_found") };
  }
  const lessonId = (resource as { lesson_id: string }).lesson_id;
  const lesson = await fetchLessonDetail(guard.supabase, lessonId);
  if (!lesson || !lesson.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  const storagePath = (resource as { storage_path: string | null }).storage_path;

  const { error } = await guard.supabase
    .from("resources")
    .delete()
    .eq("id", parsed.data);
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "resource_delete_failed"),
    };
  }
  if (storagePath) {
    await removeStorageObjects(guard.supabase, "learning", [storagePath]);
  }
  revalidateLearningPaths(locale, [
    `/${locale}/learning/lessons/${lessonId}`,
    `/${locale}/learning/courses/${lesson.courseId}`,
  ]);
  redirect(`/${locale}/learning/lessons/${lessonId}?resource_deleted=1`);
}

// Learner interactions ----------------------------------------------------------

export async function toggleLessonBookmarkAction(
  localeRaw: string,
  lessonId: string,
): Promise<
  { ok: true; bookmarked: boolean } | { ok: false; message: string }
> {
  const locale = isLocale(localeRaw) ? localeRaw : defaultLocale;
  const dict = await getDictionary(locale);
  const session = await getSession();
  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("learning:bookmark", session.user.id, 120, 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }
  const parsedId = lessonIdSchema.safeParse(lessonId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "lesson_not_found") };
  }

  const { data: existing, error: existingError } = await session.supabase
    .from("lesson_bookmarks")
    .select("lesson_id")
    .eq("user_id", session.user.id)
    .eq("lesson_id", parsedId.data)
    .maybeSingle();
  if (existingError) {
    return {
      ok: false,
      message: getErrorMessage(dict, existingError, "lesson_bookmark_failed"),
    };
  }

  if (existing) {
    const { error } = await session.supabase
      .from("lesson_bookmarks")
      .delete()
      .eq("user_id", session.user.id)
      .eq("lesson_id", parsedId.data);
    if (error) {
      return {
        ok: false,
        message: getErrorMessage(dict, error, "lesson_bookmark_failed"),
      };
    }
    revalidateLearningPaths(locale, [
      `/${locale}/bookmarks`,
      `/${locale}/learning/lessons/${lessonId}`,
    ]);
    return { ok: true, bookmarked: false };
  }

  const { error } = await session.supabase.from("lesson_bookmarks").insert({
    user_id: session.user.id,
    lesson_id: parsedId.data,
  });
  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "lesson_bookmark_failed"),
    };
  }
  revalidateLearningPaths(locale, [
    `/${locale}/bookmarks`,
    `/${locale}/learning/lessons/${lessonId}`,
  ]);
  return { ok: true, bookmarked: true };
}

export async function toggleLessonCompletionAction(
  localeRaw: string,
  lessonId: string,
): Promise<
  { ok: true; completed: boolean } | { ok: false; message: string }
> {
  const locale = isLocale(localeRaw) ? localeRaw : defaultLocale;
  const dict = await getDictionary(locale);
  const session = await getSession();
  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("learning:progress", session.user.id, 120, 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }
  const parsedId = lessonIdSchema.safeParse(lessonId);
  if (!parsedId.success) {
    return { ok: false, message: dictionaryError(dict, "lesson_not_found") };
  }

  const { data: existing, error: existingError } = await session.supabase
    .from("learning_progress")
    .select("lesson_id")
    .eq("user_id", session.user.id)
    .eq("lesson_id", parsedId.data)
    .maybeSingle();
  if (existingError) {
    return {
      ok: false,
      message: getErrorMessage(dict, existingError, "lesson_progress_failed"),
    };
  }

  if (existing) {
    const { error } = await session.supabase
      .from("learning_progress")
      .delete()
      .eq("user_id", session.user.id)
      .eq("lesson_id", parsedId.data);
    if (error) {
      return {
        ok: false,
        message: getErrorMessage(dict, error, "lesson_progress_failed"),
      };
    }
    revalidateLearningPaths(locale, [`/${locale}/learning/lessons/${lessonId}`]);
    return { ok: true, completed: false };
  }

  const { error } = await session.supabase.from("learning_progress").insert({
    user_id: session.user.id,
    lesson_id: parsedId.data,
  });
  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "lesson_progress_failed"),
    };
  }
  revalidateLearningPaths(locale, [`/${locale}/learning/lessons/${lessonId}`]);
  return { ok: true, completed: true };
}

export async function rateLessonAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  void locale;
  const session = await getSession();
  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("learning:rate", session.user.id, 60, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const rawRating = formString(formData, "rating").trim();
  const parsed = parseWithSchema(
    lessonRatingSchema,
    {
      lessonId: formString(formData, "lessonId"),
      rating: rawRating ? Number(rawRating) : Number.NaN,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { error } = await session.supabase.from("lesson_ratings").upsert(
    {
      user_id: session.user.id,
      lesson_id: parsed.data.lessonId,
      rating: parsed.data.rating,
    },
    { onConflict: "user_id,lesson_id" },
  );
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "lesson_rating_failed"),
    };
  }
  const lesson = await fetchLessonDetail(session.supabase, parsed.data.lessonId);
  revalidateLearningPaths(locale, [
    `/${locale}/learning/lessons/${parsed.data.lessonId}`,
    ...(lesson ? [`/${locale}/learning/courses/${lesson.courseId}`] : []),
  ]);
  return { status: "success", message: dict.learning.ratedSuccess };
}
