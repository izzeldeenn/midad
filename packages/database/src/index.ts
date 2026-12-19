import type { MembershipType, UserRole } from "@midad/shared";

/**
 * Hand-written row types for the Phase 1 schema.
 * They can later be replaced by `supabase gen types typescript` output.
 */

export interface UniversityRow {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  city: string | null;
  logo_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface FacultyRow {
  id: string;
  university_id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  created_at: string;
}

export interface DepartmentRow {
  id: string;
  faculty_id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  locale: "ar" | "en";
  university_id: string | null;
  faculty_id: string | null;
  department_id: string | null;
  academic_year: string | null;
  is_public: boolean;
  show_university: boolean;
  created_at: string;
  updated_at: string;
}

export interface MembershipRow {
  id: string;
  user_id: string;
  type: MembershipType;
  is_primary: boolean;
  verified_at: string | null;
  created_at: string;
}

export interface RoleRow {
  id: string;
  slug: UserRole;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role_id: string;
  university_id: string | null;
  granted_by: string | null;
  granted_at: string;
}

export interface VerificationRequestRow {
  id: string;
  user_id: string;
  university_id: string;
  faculty_id: string;
  department_id: string;
  academic_year: string;
  method: string;
  proof_url: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export * from "./tables";
