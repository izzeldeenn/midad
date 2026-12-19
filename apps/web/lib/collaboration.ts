import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectStatus } from "@midad/shared";

export type ProjectApplicationStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn";

export interface ProjectView {
  id: string;
  createdBy: string;
  ownerUsername: string;
  ownerDisplayName: string;
  ownerAvatarUrl: string | null;
  title: string;
  description: string;
  status: ProjectStatus;
  maxMembers: number;
  deadline: string | null;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  skillCount: number;
  isManager: boolean;
  isMember: boolean;
  applicationStatus: ProjectApplicationStatus | null;
}

interface RawProjectRow {
  id: string;
  created_by: string;
  owner_username: string;
  owner_display_name: string;
  owner_avatar_url: string | null;
  title: string;
  description: string;
  status: ProjectStatus;
  max_members: number;
  deadline: string | null;
  created_at: string;
  updated_at: string;
  member_count: number | null;
  skill_count: number | null;
  is_manager: boolean | null;
  is_member: boolean | null;
  application_status: ProjectApplicationStatus | null;
}

function mapProject(row: RawProjectRow): ProjectView {
  return {
    id: row.id,
    createdBy: row.created_by,
    ownerUsername: row.owner_username,
    ownerDisplayName: row.owner_display_name,
    ownerAvatarUrl: row.owner_avatar_url,
    title: row.title,
    description: row.description,
    status: row.status,
    maxMembers: row.max_members,
    deadline: row.deadline,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    memberCount: row.member_count ?? 0,
    skillCount: row.skill_count ?? 0,
    isManager: Boolean(row.is_manager),
    isMember: Boolean(row.is_member),
    applicationStatus: row.application_status,
  };
}

export async function fetchProjects(
  supabase: SupabaseClient,
  options: { status?: string | null; limit?: number } = {},
): Promise<{ rows: ProjectView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_projects", {
    p_status: options.status ?? null,
    p_limit: options.limit ?? 24,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawProjectRow[]).map(mapProject),
    failed: false,
  };
}

export async function fetchProjectDetail(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ProjectView | null> {
  const { data, error } = await supabase.rpc("get_project_detail", {
    p_project_id: projectId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawProjectRow
    | undefined;
  return row ? mapProject(row) : null;
}

export interface ProjectSkillView {
  id: string;
  name: string;
}

export async function fetchProjectSkills(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ProjectSkillView[]> {
  const { data, error } = await supabase.rpc("get_project_skills", {
    p_project_id: projectId,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as Array<{ id: string; name: string }>).map((row) => ({
    id: row.id,
    name: row.name,
  }));
}

export interface ProjectMemberView {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: "owner" | "member";
  joinedAt: string;
}

export async function fetchProjectMembers(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ProjectMemberView[]> {
  const { data, error } = await supabase.rpc("get_project_members", {
    p_project_id: projectId,
  });
  if (error || !Array.isArray(data)) return [];
  return (
    data as unknown as Array<{
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      role: "owner" | "member";
      joined_at: string;
    }>
  ).map((row) => ({
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    role: row.role,
    joinedAt: row.joined_at,
  }));
}

export interface ProjectApplicationView {
  id: string;
  projectId: string;
  applicantId: string;
  applicantUsername: string;
  applicantDisplayName: string;
  applicantAvatarUrl: string | null;
  message: string;
  status: ProjectApplicationStatus;
  reviewedAt: string | null;
  createdAt: string;
}

export async function fetchProjectApplications(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ProjectApplicationView[]> {
  const { data, error } = await supabase.rpc("get_project_applications", {
    p_project_id: projectId,
  });
  if (error || !Array.isArray(data)) return [];
  return (
    data as unknown as Array<{
      id: string;
      project_id: string;
      applicant_id: string;
      applicant_username: string;
      applicant_display_name: string;
      applicant_avatar_url: string | null;
      message: string;
      status: ProjectApplicationStatus;
      reviewed_at: string | null;
      created_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    projectId: row.project_id,
    applicantId: row.applicant_id,
    applicantUsername: row.applicant_username,
    applicantDisplayName: row.applicant_display_name,
    applicantAvatarUrl: row.applicant_avatar_url,
    message: row.message,
    status: row.status,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  }));
}
