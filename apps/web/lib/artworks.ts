import type { SupabaseClient } from "@supabase/supabase-js";
import type { PrivacyLevel } from "@midad/shared";

export interface ArtworkCategoryInfo {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
}

export interface ArtworkMediaInfo {
  id: string;
  storage_path: string;
  position: number;
}

export interface ArtworkListItem {
  id: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  created_at: string;
  updated_at: string;
  category: ArtworkCategoryInfo | null;
  media: ArtworkMediaInfo[];
  tags: string[];
}

export const ARTWORK_LIST_SELECT =
  "id, title, description, category_id, year, materials, visibility, created_at, updated_at, artwork_categories!artworks_category_id_fkey(id, slug, name_ar, name_en), artwork_media(id, storage_path, position), artwork_tags(tags(name))";

export function relationOne<T>(value: unknown): T | null {
  if (!value) return null;
  if (Array.isArray(value)) return (value[0] as T | undefined) ?? null;
  return value as T;
}

interface RawArtworkRow {
  id: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  created_at: string;
  updated_at: string;
  artwork_categories?: unknown;
  artwork_media?: unknown;
  artwork_tags?: unknown;
}

export function mapArtworkRow(raw: unknown): ArtworkListItem {
  const row = raw as RawArtworkRow;
  const category = relationOne<ArtworkCategoryInfo>(row.artwork_categories);
  const media = Array.isArray(row.artwork_media)
    ? (row.artwork_media as ArtworkMediaInfo[])
        .slice()
        .sort((a, b) => a.position - b.position)
    : [];
  const tags = Array.isArray(row.artwork_tags)
    ? (row.artwork_tags as Array<{ tags?: unknown }>)
        .map((entry) => relationOne<{ name: string }>(entry.tags)?.name)
        .filter((name): name is string => Boolean(name))
    : [];

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    year: row.year,
    materials: row.materials,
    visibility: row.visibility,
    created_at: row.created_at,
    updated_at: row.updated_at,
    category,
    media,
    tags,
  };
}

export async function getArtworkCategories(
  supabase: SupabaseClient | null,
): Promise<ArtworkCategoryInfo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("artwork_categories")
    .select("id, slug, name_ar, name_en")
    .order("sort_order", { ascending: true });
  if (error) return [];
  return (data ?? []) as ArtworkCategoryInfo[];
}

export function filterArtworks(
  items: ArtworkListItem[],
  options: { category?: string | null; query?: string | null },
): ArtworkListItem[] {
  const category = options.category?.trim().toLowerCase() ?? "";
  const query = options.query?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    if (category && item.category?.slug !== category) return false;
    if (!query) return true;
    const haystack = [
      item.title,
      item.description ?? "",
      item.materials ?? "",
      ...item.tags,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function artworkVisibilityKey(visibility: PrivacyLevel): PrivacyLevel {
  return visibility;
}
