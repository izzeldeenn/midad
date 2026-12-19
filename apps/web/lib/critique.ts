import type { SupabaseClient } from "@supabase/supabase-js";
import type { CritiqueAxis, CritiqueFocus } from "@midad/shared";

export interface CritiqueRequestView {
  id: string;
  artworkId: string;
  userId: string;
  focus: CritiqueFocus;
  note: string | null;
  status: "open" | "closed";
  closedAt: string | null;
  createdAt: string;
}

export interface CritiqueView {
  id: string;
  requestId: string;
  userId: string;
  axis: CritiqueAxis;
  body: string;
  helpful: boolean;
  createdAt: string;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export async function fetchCritiqueRequest(
  supabase: SupabaseClient,
  artworkId: string,
): Promise<CritiqueRequestView | null> {
  const { data, error } = await supabase.rpc("get_critique_request", {
    p_artwork_id: artworkId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        id: string;
        artwork_id: string;
        user_id: string;
        focus: CritiqueFocus;
        note: string | null;
        status: "open" | "closed";
        closed_at: string | null;
        created_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    artworkId: row.artwork_id,
    userId: row.user_id,
    focus: row.focus,
    note: row.note,
    status: row.status,
    closedAt: row.closed_at,
    createdAt: row.created_at,
  };
}

export async function fetchArtworkCritiques(
  supabase: SupabaseClient,
  artworkId: string,
): Promise<CritiqueView[]> {
  const { data, error } = await supabase.rpc("get_artwork_critiques", {
    p_artwork_id: artworkId,
  });
  if (error || !Array.isArray(data)) return [];
  const rows = data as Array<{
    id: string;
    request_id: string;
    user_id: string;
    axis: CritiqueAxis;
    body: string;
    helpful: boolean | null;
    created_at: string;
    author_username: string;
    author_display_name: string;
    author_avatar_url: string | null;
  }>;
  return rows.map((row) => ({
    id: row.id,
    requestId: row.request_id,
    userId: row.user_id,
    axis: row.axis,
    body: row.body,
    helpful: Boolean(row.helpful),
    createdAt: row.created_at,
    author: {
      username: row.author_username,
      displayName: row.author_display_name,
      avatarUrl: row.author_avatar_url,
    },
  }));
}
