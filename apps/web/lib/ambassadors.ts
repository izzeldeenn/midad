import type { SupabaseClient } from "@supabase/supabase-js";

export interface RawAmbassadorRow {
  id: string;
  user_id: string;
  username?: string;
  display_name?: string;
  avatar_url?: string | null;
  bio: string | null;
  term_start: string;
  term_end: string | null;
  is_active?: boolean | null;
  department_id: string;
  department_name_ar: string;
  department_name_en: string;
  faculty_id: string;
  faculty_name_ar: string;
  faculty_name_en: string;
  university_id: string;
  university_name_ar: string;
  university_name_en: string;
}

export interface AmbassadorView {
  id: string;
  userId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  termStart: string;
  termEnd: string | null;
  isActive: boolean;
  departmentId: string;
  departmentNameAr: string;
  departmentNameEn: string;
  facultyId: string;
  facultyNameAr: string;
  facultyNameEn: string;
  universityId: string;
  universityNameAr: string;
  universityNameEn: string;
}

function mapAmbassadorRow(
  row: RawAmbassadorRow,
  requireActive = true,
): AmbassadorView & { isActive: boolean } {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username ?? null,
    displayName: row.display_name ?? null,
    avatarUrl: row.avatar_url ?? null,
    bio: row.bio,
    termStart: row.term_start,
    termEnd: row.term_end,
    isActive: row.is_active ?? (requireActive ? true : false),
    departmentId: row.department_id,
    departmentNameAr: row.department_name_ar,
    departmentNameEn: row.department_name_en,
    facultyId: row.faculty_id,
    facultyNameAr: row.faculty_name_ar,
    facultyNameEn: row.faculty_name_en,
    universityId: row.university_id,
    universityNameAr: row.university_name_ar,
    universityNameEn: row.university_name_en,
  };
}

export async function fetchDepartmentAmbassadors(
  supabase: SupabaseClient,
  options: {
    universityId?: string | null;
    departmentId?: string | null;
    includeInactive?: boolean;
    limit?: number;
  } = {},
): Promise<AmbassadorView[]> {
  const { data, error } = await supabase.rpc("get_department_ambassadors", {
    p_university_id: options.universityId ?? null,
    p_department_id: options.departmentId ?? null,
    p_include_inactive: options.includeInactive ?? false,
    p_limit: options.limit ?? 60,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawAmbassadorRow[]).map((row) =>
    mapAmbassadorRow(row, false),
  );
}

export async function fetchProfileAmbassadors(
  supabase: SupabaseClient,
  userId: string,
): Promise<AmbassadorView[]> {
  const { data, error } = await supabase.rpc("get_profile_ambassadors", {
    p_user_id: userId,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawAmbassadorRow[]).map((row) =>
    mapAmbassadorRow(row, true),
  );
}
