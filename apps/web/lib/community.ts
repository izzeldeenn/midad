import type { SupabaseClient } from "@supabase/supabase-js";
import type { PrivacyLevel } from "@midad/shared";
import { getSignedMediaUrls, getSignedPostMediaUrls } from "@/lib/storage";

export interface RawPostRow {
  id: string;
  user_id: string;
  body: string;
  video_url: string | null;
  visibility: PrivacyLevel;
  category_id: string | null;
  category_slug: string | null;
  category_name_ar: string | null;
  category_name_en: string | null;
  artwork_id: string | null;
  created_at: string;
  updated_at: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  media: unknown;
  reaction_count: number | null;
  comment_count: number | null;
  viewer_reacted: boolean | null;
  viewer_bookmarked: boolean | null;
  viewer_follows_author: boolean | null;
  artwork: unknown;
  total_count: number | string | null;
}

export interface RawPostMediaRow {
  id: string;
  storage_path: string;
  position: number;
}

export interface RawPostArtworkRow {
  id: string;
  title: string;
  cover_path: string | null;
}

export interface PostMediaView {
  id: string;
  url: string | null;
}

export interface PostArtworkView {
  id: string;
  title: string;
  coverUrl: string | null;
}

export interface CommunityPostView {
  id: string;
  userId: string;
  body: string;
  videoUrl: string | null;
  visibility: PrivacyLevel;
  categorySlug: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  artworkId: string | null;
  createdAt: string;
  updatedAt: string;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  media: PostMediaView[];
  reactionCount: number;
  commentCount: number;
  viewerReacted: boolean;
  viewerBookmarked: boolean;
  viewerFollowsAuthor: boolean;
  artwork: PostArtworkView | null;
  isOwner: boolean;
}

export interface CommentView {
  id: string;
  postId: string;
  userId: string;
  body: string;
  createdAt: string;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export interface RawCommentRow {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
}

function parseMedia(raw: unknown): RawPostMediaRow[] {
  if (!Array.isArray(raw)) return [];
  return (raw as RawPostMediaRow[])
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.storage_path === "string",
    )
    .slice()
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

function parseArtwork(raw: unknown): RawPostArtworkRow | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Partial<RawPostArtworkRow>;
  if (typeof value.id !== "string" || typeof value.title !== "string") {
    return null;
  }
  return {
    id: value.id,
    title: value.title,
    cover_path: typeof value.cover_path === "string" ? value.cover_path : null,
  };
}

export async function hydratePostViews(
  supabase: SupabaseClient,
  rows: RawPostRow[],
  viewerId: string | null,
): Promise<CommunityPostView[]> {
  const mediaPaths = rows.flatMap((row) =>
    parseMedia(row.media).map((item) => item.storage_path),
  );
  const artworkPaths = rows
    .map((row) => parseArtwork(row.artwork)?.cover_path ?? null)
    .filter((path): path is string => Boolean(path));

  const [postUrls, artworkUrls] = await Promise.all([
    getSignedPostMediaUrls(supabase, mediaPaths),
    getSignedMediaUrls(supabase, artworkPaths),
  ]);

  return rows.map((row) => {
    const mediaRows = parseMedia(row.media);
    const artworkRow = parseArtwork(row.artwork);
    return {
      id: row.id,
      userId: row.user_id,
      body: row.body,
      videoUrl: typeof row.video_url === "string" ? row.video_url : null,
      visibility: row.visibility,
      categorySlug: row.category_slug,
      categoryNameAr: row.category_name_ar,
      categoryNameEn: row.category_name_en,
      artworkId: row.artwork_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      author: {
        username: row.author_username,
        displayName: row.author_display_name,
        avatarUrl: row.author_avatar_url,
      },
      media: mediaRows.map((item) => ({
        id: item.id,
        url: postUrls[item.storage_path] ?? null,
      })),
      reactionCount: row.reaction_count ?? 0,
      commentCount: row.comment_count ?? 0,
      viewerReacted: Boolean(row.viewer_reacted),
      viewerBookmarked: Boolean(row.viewer_bookmarked),
      viewerFollowsAuthor: Boolean(row.viewer_follows_author),
      artwork: artworkRow
        ? {
            id: artworkRow.id,
            title: artworkRow.title,
            coverUrl: artworkRow.cover_path
              ? (artworkUrls[artworkRow.cover_path] ?? null)
              : null,
          }
        : null,
      isOwner: viewerId !== null && viewerId === row.user_id,
    };
  });
}

export async function fetchFeedPosts(
  supabase: SupabaseClient,
  options: {
    limit?: number;
    offset?: number;
    categorySlug?: string | null;
    query?: string | null;
    followingOnly?: boolean;
    bookmarkedOnly?: boolean;
  },
): Promise<{ rows: RawPostRow[]; totalCount: number; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_feed_posts", {
    p_limit: options.limit ?? 10,
    p_offset: options.offset ?? 0,
    p_category_slug: options.categorySlug ?? null,
    p_query: options.query ?? null,
    p_following_only: options.followingOnly ?? false,
    p_bookmarked_only: options.bookmarkedOnly ?? false,
  });

  if (error || !Array.isArray(data)) {
    return { rows: [], totalCount: 0, failed: Boolean(error) };
  }

  const rows = data as unknown as RawPostRow[];
  const totalCount = rows.length > 0 ? Number(rows[0]?.total_count ?? rows.length) : 0;
  return { rows, totalCount, failed: false };
}

export async function fetchPostDetail(
  supabase: SupabaseClient,
  postId: string,
): Promise<RawPostRow | null> {
  const { data, error } = await supabase.rpc("get_post_detail", {
    p_post_id: postId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as RawPostRow | undefined;
  return row ?? null;
}

export async function fetchPostComments(
  supabase: SupabaseClient,
  postId: string,
): Promise<CommentView[]> {
  const { data, error } = await supabase.rpc("get_post_comments", {
    p_post_id: postId,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawCommentRow[]).map(mapCommentRow);
}

export function mapCommentRow(row: RawCommentRow): CommentView {
  return {
    id: row.id,
    postId: row.post_id,
    userId: row.user_id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      username: row.author_username,
      displayName: row.author_display_name,
      avatarUrl: row.author_avatar_url,
    },
  };
}

export async function fetchProfileFollowInfo(
  supabase: SupabaseClient,
  userId: string,
): Promise<{
  followerCount: number;
  followingCount: number;
  viewerFollowing: boolean;
}> {
  const { data, error } = await supabase.rpc("get_profile_follow_info", {
    p_user_id: userId,
  });
  if (error) {
    return { followerCount: 0, followingCount: 0, viewerFollowing: false };
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        follower_count?: number;
        following_count?: number;
        viewer_following?: boolean;
      }
    | undefined;
  return {
    followerCount: Number(row?.follower_count ?? 0),
    followingCount: Number(row?.following_count ?? 0),
    viewerFollowing: Boolean(row?.viewer_following),
  };
}

export interface PublicProfileSearchRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
}

export async function searchPublicProfiles(
  supabase: SupabaseClient,
  query: string,
  limit = 12,
): Promise<PublicProfileSearchRow[]> {
  const { data, error } = await supabase.rpc("search_public_profiles", {
    p_query: query,
    p_limit: limit,
    p_offset: 0,
  });
  if (error || !Array.isArray(data)) return [];
  return data as unknown as PublicProfileSearchRow[];
}

export interface SearchArtworkRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  created_at: string;
  category_slug: string | null;
  category_name_ar: string | null;
  category_name_en: string | null;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  cover_path: string | null;
}

export async function searchArtworks(
  supabase: SupabaseClient,
  query: string,
  limit = 12,
  offset = 0,
): Promise<SearchArtworkRow[]> {
  const { data, error } = await supabase.rpc("search_artworks", {
    p_query: query,
    p_limit: limit,
    p_offset: offset,
  });
  if (error || !Array.isArray(data)) return [];
  return data as unknown as SearchArtworkRow[];
}

export interface ModerationReportRow {
  id: string;
  target_type: "post" | "comment" | "artwork" | "profile";
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  reporter_username: string | null;
  reporter_display_name: string | null;
  target_preview: string | null;
  target_author_username: string | null;
}

export async function fetchModerationReports(
  supabase: SupabaseClient,
  status = "open",
  limit = 50,
): Promise<ModerationReportRow[]> {
  const { data, error } = await supabase.rpc("get_moderation_reports", {
    p_status: status,
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) return [];
  return data as unknown as ModerationReportRow[];
}
