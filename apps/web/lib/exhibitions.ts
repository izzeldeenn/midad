import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExhibitionStatus } from "@midad/shared";

export interface RawExhibitionRow {
  id: string;
  created_by: string;
  university_id: string | null;
  university_name_ar: string | null;
  university_name_en: string | null;
  title: string;
  description: string;
  curator_note: string | null;
  status: ExhibitionStatus;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
  artwork_count: number | null;
  cover_path: string | null;
  is_manager: boolean | null;
}

export interface ExhibitionView {
  id: string;
  createdBy: string;
  universityId: string | null;
  universityNameAr: string | null;
  universityNameEn: string | null;
  title: string;
  description: string;
  curatorNote: string | null;
  status: ExhibitionStatus;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  artworkCount: number;
  coverPath: string | null;
  isManager: boolean;
}

function mapExhibitionRow(row: RawExhibitionRow): ExhibitionView {
  return {
    id: row.id,
    createdBy: row.created_by,
    universityId: row.university_id,
    universityNameAr: row.university_name_ar,
    universityNameEn: row.university_name_en,
    title: row.title,
    description: row.description,
    curatorNote: row.curator_note,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    artworkCount: row.artwork_count ?? 0,
    coverPath: row.cover_path,
    isManager: Boolean(row.is_manager),
  };
}

export async function fetchExhibitions(
  supabase: SupabaseClient,
  status: ExhibitionStatus | null = null,
  limit = 24,
): Promise<{ rows: ExhibitionView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_exhibitions", {
    p_status: status,
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawExhibitionRow[]).map(mapExhibitionRow),
    failed: false,
  };
}

export async function fetchExhibitionDetail(
  supabase: SupabaseClient,
  exhibitionId: string,
): Promise<ExhibitionView | null> {
  const { data, error } = await supabase.rpc("get_exhibition_detail", {
    p_exhibition_id: exhibitionId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawExhibitionRow
    | undefined;
  return row ? mapExhibitionRow(row) : null;
}

export interface RawExhibitionArtworkRow {
  id: string;
  exhibition_id: string;
  artwork_id: string;
  sort_order: number;
  created_at: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  category_slug: string | null;
  category_name_ar: string | null;
  category_name_en: string | null;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  cover_path: string | null;
  is_own_artwork: boolean | null;
}

export interface ExhibitionArtworkView {
  id: string;
  exhibitionId: string;
  artworkId: string;
  sortOrder: number;
  createdAt: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  categorySlug: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  coverPath: string | null;
  isOwnArtwork: boolean;
}

export async function fetchExhibitionArtworks(
  supabase: SupabaseClient,
  exhibitionId: string,
): Promise<ExhibitionArtworkView[]> {
  const { data, error } = await supabase.rpc("get_exhibition_artworks", {
    p_exhibition_id: exhibitionId,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawExhibitionArtworkRow[]).map((row) => ({
    id: row.id,
    exhibitionId: row.exhibition_id,
    artworkId: row.artwork_id,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    title: row.title,
    description: row.description,
    year: row.year,
    materials: row.materials,
    categorySlug: row.category_slug,
    categoryNameAr: row.category_name_ar,
    categoryNameEn: row.category_name_en,
    author: {
      username: row.author_username,
      displayName: row.author_display_name,
      avatarUrl: row.author_avatar_url,
    },
    coverPath: row.cover_path,
    isOwnArtwork: Boolean(row.is_own_artwork),
  }));
}
