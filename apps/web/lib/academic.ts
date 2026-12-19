import type { SupabaseClient } from "@supabase/supabase-js";
import {
  emptyAcademicTree,
  type AcademicTree,
  type DepartmentOption,
  type FacultyOption,
  type UniversityOption,
} from "./academic-types";

export async function getAcademicTree(
  supabase: SupabaseClient | null,
): Promise<AcademicTree> {
  if (!supabase) return emptyAcademicTree;

  const [universitiesRes, facultiesRes, departmentsRes] = await Promise.all([
    supabase
      .from("universities")
      .select("id, slug, name_ar, name_en, city")
      .eq("is_active", true)
      .order("name_ar", { ascending: true }),
    supabase
      .from("faculties")
      .select("id, university_id, slug, name_ar, name_en")
      .order("name_ar", { ascending: true }),
    supabase
      .from("departments")
      .select("id, faculty_id, slug, name_ar, name_en")
      .order("name_ar", { ascending: true }),
  ]);

  if (universitiesRes.error || facultiesRes.error || departmentsRes.error) {
    return emptyAcademicTree;
  }

  return {
    universities: (universitiesRes.data ?? []) as UniversityOption[],
    faculties: (facultiesRes.data ?? []) as FacultyOption[],
    departments: (departmentsRes.data ?? []) as DepartmentOption[],
  };
}
