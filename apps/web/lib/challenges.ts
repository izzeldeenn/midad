import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChallengeStatus } from "@midad/shared";
import { getSignedMediaUrls } from "@/lib/storage";

export interface RawChallengeRow {
  id: string;
  created_by: string;
  university_id: string | null;
  university_name_ar: string | null;
  university_name_en: string | null;
  category_id: string | null;
  category_slug: string | null;
  category_name_ar: string | null;
  category_name_en: string | null;
  title: string;
  description: string;
  rules: string | null;
  status: ChallengeStatus;
  starts_at: string;
  submissions_deadline_at: string;
  voting_deadline_at: string | null;
  max_votes_per_user: number;
  created_at: string;
  updated_at: string;
  submission_count: number | null;
  viewer_submitted: boolean | null;
  is_manager: boolean | null;
}

export interface ChallengeView {
  id: string;
  createdBy: string;
  universityId: string | null;
  universityNameAr: string | null;
  universityNameEn: string | null;
  categoryId: string | null;
  categorySlug: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  title: string;
  description: string;
  rules: string | null;
  status: ChallengeStatus;
  startsAt: string;
  submissionsDeadlineAt: string;
  votingDeadlineAt: string | null;
  maxVotesPerUser: number;
  createdAt: string;
  updatedAt: string;
  submissionCount: number;
  viewerSubmitted: boolean;
  isManager: boolean;
}

function mapChallengeRow(row: RawChallengeRow): ChallengeView {
  return {
    id: row.id,
    createdBy: row.created_by,
    universityId: row.university_id,
    universityNameAr: row.university_name_ar,
    universityNameEn: row.university_name_en,
    categoryId: row.category_id,
    categorySlug: row.category_slug,
    categoryNameAr: row.category_name_ar,
    categoryNameEn: row.category_name_en,
    title: row.title,
    description: row.description,
    rules: row.rules,
    status: row.status,
    startsAt: row.starts_at,
    submissionsDeadlineAt: row.submissions_deadline_at,
    votingDeadlineAt: row.voting_deadline_at,
    maxVotesPerUser: row.max_votes_per_user,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    submissionCount: row.submission_count ?? 0,
    viewerSubmitted: Boolean(row.viewer_submitted),
    isManager: Boolean(row.is_manager),
  };
}

export async function fetchChallenges(
  supabase: SupabaseClient,
  status: ChallengeStatus | null = null,
): Promise<{ rows: ChallengeView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_challenges", {
    p_status: status,
    p_limit: 60,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawChallengeRow[]).map(mapChallengeRow),
    failed: false,
  };
}

export async function fetchChallengeDetail(
  supabase: SupabaseClient,
  challengeId: string,
): Promise<ChallengeView | null> {
  const { data, error } = await supabase.rpc("get_challenge_detail", {
    p_challenge_id: challengeId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawChallengeRow
    | undefined;
  return row ? mapChallengeRow(row) : null;
}

export interface RawChallengeSubmissionRow {
  id: string;
  challenge_id: string;
  user_id: string;
  artwork_id: string;
  statement: string | null;
  created_at: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  artwork_title: string;
  cover_path: string | null;
  vote_count: number | null;
  viewer_voted: boolean | null;
  is_own_submission: boolean | null;
}

export interface ChallengeSubmissionView {
  id: string;
  userId: string;
  artworkId: string;
  statement: string | null;
  createdAt: string;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  artworkTitle: string;
  coverUrl: string | null;
  voteCount: number;
  viewerVoted: boolean;
  isOwnSubmission: boolean;
}

export async function fetchChallengeSubmissions(
  supabase: SupabaseClient,
  challengeId: string,
): Promise<ChallengeSubmissionView[]> {
  const { data, error } = await supabase.rpc("get_challenge_submissions", {
    p_challenge_id: challengeId,
  });
  if (error || !Array.isArray(data)) return [];

  const rows = data as unknown as RawChallengeSubmissionRow[];
  const coverPaths = rows
    .map((row) => row.cover_path)
    .filter((path): path is string => Boolean(path));
  const coverUrls = await getSignedMediaUrls(supabase, coverPaths);

  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    artworkId: row.artwork_id,
    statement: row.statement,
    createdAt: row.created_at,
    author: {
      username: row.author_username,
      displayName: row.author_display_name,
      avatarUrl: row.author_avatar_url,
    },
    artworkTitle: row.artwork_title,
    coverUrl: row.cover_path ? (coverUrls[row.cover_path] ?? null) : null,
    voteCount: row.vote_count ?? 0,
    viewerVoted: Boolean(row.viewer_voted),
    isOwnSubmission: Boolean(row.is_own_submission),
  }));
}

export interface UserAchievementView {
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  referenceId: string | null;
  awardedAt: string;
}

export async function fetchUserAchievements(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserAchievementView[]> {
  const { data, error } = await supabase.rpc("get_user_achievements", {
    p_user_id: userId,
  });
  if (error || !Array.isArray(data)) return [];
  const rows = data as Array<{
    slug: string;
    name_ar: string;
    name_en: string;
    description_ar: string | null;
    description_en: string | null;
    reference_id: string | null;
    awarded_at: string;
  }>;
  return rows.map((row) => ({
    slug: row.slug,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    referenceId: row.reference_id,
    awardedAt: row.awarded_at,
  }));
}
