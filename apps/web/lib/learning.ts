import type { SupabaseClient } from "@supabase/supabase-js";
import type { CourseLevel, LearningStatus } from "@midad/shared";

export interface RawLearningPathRow {
  id: string;
  created_by: string;
  title: string;
  description: string;
  status: LearningStatus;
  created_at: string;
  updated_at: string;
  course_count: number | null;
  lesson_count: number | null;
  is_manager: boolean | null;
}

export interface LearningPathView {
  id: string;
  createdBy: string;
  title: string;
  description: string;
  status: LearningStatus;
  createdAt: string;
  updatedAt: string;
  courseCount: number;
  lessonCount: number;
  isManager: boolean;
}

function mapPath(row: RawLearningPathRow): LearningPathView {
  return {
    id: row.id,
    createdBy: row.created_by,
    title: row.title,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    courseCount: row.course_count ?? 0,
    lessonCount: row.lesson_count ?? 0,
    isManager: Boolean(row.is_manager),
  };
}

export async function fetchLearningPaths(
  supabase: SupabaseClient,
  limit = 24,
): Promise<{ rows: LearningPathView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_learning_paths", {
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawLearningPathRow[]).map(mapPath),
    failed: false,
  };
}

export async function fetchLearningPathDetail(
  supabase: SupabaseClient,
  pathId: string,
): Promise<LearningPathView | null> {
  const { data, error } = await supabase.rpc("get_learning_path_detail", {
    p_path_id: pathId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawLearningPathRow
    | undefined;
  return row ? mapPath(row) : null;
}

export interface RawCourseRow {
  id: string;
  path_id: string | null;
  path_title: string | null;
  created_by: string;
  title: string;
  description: string;
  level: CourseLevel;
  status: LearningStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
  lesson_count: number | null;
  rating_average: number | string | null;
  rating_count: number | null;
  is_manager: boolean | null;
}

export interface CourseView {
  id: string;
  pathId: string | null;
  pathTitle: string | null;
  createdBy: string;
  title: string;
  description: string;
  level: CourseLevel;
  status: LearningStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  lessonCount: number;
  ratingAverage: number | null;
  ratingCount: number;
  isManager: boolean;
}

function mapCourse(row: RawCourseRow): CourseView {
  const average =
    row.rating_average === null || row.rating_average === undefined
      ? null
      : Number(row.rating_average);
  return {
    id: row.id,
    pathId: row.path_id,
    pathTitle: row.path_title,
    createdBy: row.created_by,
    title: row.title,
    description: row.description,
    level: row.level,
    status: row.status,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lessonCount: row.lesson_count ?? 0,
    ratingAverage: average !== null && Number.isFinite(average) ? average : null,
    ratingCount: row.rating_count ?? 0,
    isManager: Boolean(row.is_manager),
  };
}

export async function fetchCourses(
  supabase: SupabaseClient,
  pathId: string | null = null,
  limit = 24,
): Promise<{ rows: CourseView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_courses", {
    p_path_id: pathId,
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawCourseRow[]).map(mapCourse),
    failed: false,
  };
}

export async function fetchCourseDetail(
  supabase: SupabaseClient,
  courseId: string,
): Promise<CourseView | null> {
  const { data, error } = await supabase.rpc("get_course_detail", {
    p_course_id: courseId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawCourseRow
    | undefined;
  return row ? mapCourse(row) : null;
}

export interface RawLessonSummaryRow {
  id: string;
  course_id: string;
  created_by: string;
  title: string;
  duration_minutes: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
  completed: boolean | null;
  bookmarked: boolean | null;
  viewer_rating: number | null;
  rating_average: number | string | null;
  rating_count: number | null;
  resource_count: number | null;
  is_manager: boolean | null;
}

export interface LessonSummaryView {
  id: string;
  courseId: string;
  createdBy: string;
  title: string;
  durationMinutes: number | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  completed: boolean;
  bookmarked: boolean;
  viewerRating: number | null;
  ratingAverage: number | null;
  ratingCount: number;
  resourceCount: number;
  isManager: boolean;
}

function mapLessonSummary(row: RawLessonSummaryRow): LessonSummaryView {
  const average =
    row.rating_average === null || row.rating_average === undefined
      ? null
      : Number(row.rating_average);
  return {
    id: row.id,
    courseId: row.course_id,
    createdBy: row.created_by,
    title: row.title,
    durationMinutes: row.duration_minutes,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completed: Boolean(row.completed),
    bookmarked: Boolean(row.bookmarked),
    viewerRating: row.viewer_rating,
    ratingAverage: average !== null && Number.isFinite(average) ? average : null,
    ratingCount: row.rating_count ?? 0,
    resourceCount: row.resource_count ?? 0,
    isManager: Boolean(row.is_manager),
  };
}

export async function fetchCourseLessons(
  supabase: SupabaseClient,
  courseId: string,
): Promise<LessonSummaryView[]> {
  const { data, error } = await supabase.rpc("get_course_lessons", {
    p_course_id: courseId,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawLessonSummaryRow[]).map(mapLessonSummary);
}

export interface RawLessonDetailRow extends RawLessonSummaryRow {
  course_title: string;
  path_id: string | null;
  path_title: string | null;
  content: string;
  external_url: string | null;
}

export interface LessonDetailView extends LessonSummaryView {
  courseTitle: string;
  pathId: string | null;
  pathTitle: string | null;
  content: string;
  externalUrl: string | null;
}

export async function fetchLessonDetail(
  supabase: SupabaseClient,
  lessonId: string,
): Promise<LessonDetailView | null> {
  const { data, error } = await supabase.rpc("get_lesson_detail", {
    p_lesson_id: lessonId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawLessonDetailRow
    | undefined;
  if (!row) return null;
  const summary = mapLessonSummary(row);
  return {
    ...summary,
    courseTitle: row.course_title,
    pathId: row.path_id,
    pathTitle: row.path_title,
    content: row.content,
    externalUrl: row.external_url,
  };
}

export interface RawLessonResourceRow {
  id: string;
  lesson_id: string;
  title: string;
  url: string | null;
  storage_path: string | null;
  created_at: string;
}

export interface LessonResourceView {
  id: string;
  lessonId: string;
  title: string;
  url: string | null;
  storagePath: string | null;
  createdAt: string;
}

export async function fetchLessonResources(
  supabase: SupabaseClient,
  lessonId: string,
): Promise<LessonResourceView[]> {
  const { data, error } = await supabase.rpc("get_lesson_resources", {
    p_lesson_id: lessonId,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawLessonResourceRow[]).map((row) => ({
    id: row.id,
    lessonId: row.lesson_id,
    title: row.title,
    url: row.url,
    storagePath: row.storage_path,
    createdAt: row.created_at,
  }));
}

export interface SavedLessonView {
  id: string;
  courseId: string;
  courseTitle: string;
  pathId: string | null;
  pathTitle: string | null;
  title: string;
  durationMinutes: number | null;
  createdAt: string;
  bookmarkedAt: string;
}

interface RawSavedLessonRow {
  id: string;
  course_id: string;
  course_title: string;
  path_id: string | null;
  path_title: string | null;
  title: string;
  duration_minutes: number | null;
  created_at: string;
  bookmarked_at: string;
}

export async function fetchSavedLessons(
  supabase: SupabaseClient,
): Promise<SavedLessonView[]> {
  const { data, error } = await supabase.rpc("get_my_learning_bookmarks");
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawSavedLessonRow[]).map((row) => ({
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    pathId: row.path_id,
    pathTitle: row.path_title,
    title: row.title,
    durationMinutes: row.duration_minutes,
    createdAt: row.created_at,
    bookmarkedAt: row.bookmarked_at,
  }));
}
