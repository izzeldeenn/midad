import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventStatus } from "@midad/shared";

export interface EventView {
  id: string;
  createdBy: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatarUrl: string | null;
  universityId: string | null;
  universityNameAr: string | null;
  universityNameEn: string | null;
  title: string;
  description: string;
  location: string;
  startsAt: string;
  endsAt: string | null;
  capacity: number | null;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
  registrationCount: number;
  coverPath: string | null;
  isManager: boolean;
  isRegistered: boolean;
  isUpcoming: boolean;
}

interface RawEventRow {
  id: string;
  created_by: string;
  creator_username: string;
  creator_display_name: string;
  creator_avatar_url: string | null;
  university_id: string | null;
  university_name_ar: string | null;
  university_name_en: string | null;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  ends_at: string | null;
  capacity: number | null;
  status: EventStatus;
  created_at: string;
  updated_at: string;
  registration_count: number | null;
  cover_path: string | null;
  is_manager: boolean | null;
  is_registered: boolean | null;
}

function mapEvent(row: RawEventRow): EventView {
  return {
    id: row.id,
    createdBy: row.created_by,
    creatorUsername: row.creator_username,
    creatorDisplayName: row.creator_display_name,
    creatorAvatarUrl: row.creator_avatar_url,
    universityId: row.university_id,
    universityNameAr: row.university_name_ar,
    universityNameEn: row.university_name_en,
    title: row.title,
    description: row.description,
    location: row.location,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    registrationCount: row.registration_count ?? 0,
    coverPath: row.cover_path,
    isManager: Boolean(row.is_manager),
    isRegistered: Boolean(row.is_registered),
    isUpcoming: new Date(row.starts_at).getTime() > Date.now(),
  };
}

export async function fetchEvents(
  supabase: SupabaseClient,
  options: { status?: string | null; limit?: number } = {},
): Promise<{ rows: EventView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_events", {
    p_status: options.status ?? null,
    p_limit: options.limit ?? 24,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawEventRow[]).map(mapEvent),
    failed: false,
  };
}

export async function fetchEventDetail(
  supabase: SupabaseClient,
  eventId: string,
): Promise<EventView | null> {
  const { data, error } = await supabase.rpc("get_event_detail", {
    p_event_id: eventId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | RawEventRow
    | undefined;
  return row ? mapEvent(row) : null;
}

export interface EventMediaView {
  id: string;
  storagePath: string;
  position: number;
}

export async function fetchEventMedia(
  supabase: SupabaseClient,
  eventId: string,
): Promise<EventMediaView[]> {
  const { data, error } = await supabase
    .from("event_media")
    .select("id, storage_path, position")
    .eq("event_id", eventId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return (data as Array<{ id: string; storage_path: string; position: number }>).map(
    (row) => ({
      id: row.id,
      storagePath: row.storage_path,
      position: row.position,
    }),
  );
}

export interface EventRegistrationView {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
}

export async function fetchEventRegistrations(
  supabase: SupabaseClient,
  eventId: string,
): Promise<EventRegistrationView[]> {
  const { data, error } = await supabase.rpc("get_event_registrations", {
    p_event_id: eventId,
  });
  if (error || !Array.isArray(data)) return [];
  return (
    data as unknown as Array<{
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      created_at: string;
    }>
  ).map((row) => ({
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  }));
}

export interface EventUniversityOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

export async function fetchEventUniversities(
  supabase: SupabaseClient,
): Promise<EventUniversityOption[]> {
  const { data, error } = await supabase
    .from("universities")
    .select("id, name_ar, name_en")
    .eq("is_active", true)
    .order("name_ar", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return (data as Array<{ id: string; name_ar: string; name_en: string }>).map(
    (row) => ({ id: row.id, nameAr: row.name_ar, nameEn: row.name_en }),
  );
}
