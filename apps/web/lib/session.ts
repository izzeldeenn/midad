import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { ProfileRow } from "@midad/database";
import { createClient } from "@/lib/supabase/server";

export interface RoleAssignment {
  slug: string;
  universityId: string | null;
}

export interface SessionContext {
  configured: boolean;
  supabase: SupabaseClient | null;
  user: User | null;
  profile: ProfileRow | null;
  roles: RoleAssignment[];
}

export async function getSession(): Promise<SessionContext> {
  const supabase = await createClient();
  if (!supabase) {
    return {
      configured: false,
      supabase: null,
      user: null,
      profile: null,
      roles: [],
    };
  }

  let user: User | null = null;
  try {
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();
    user = currentUser;
  } catch {
    user = null;
  }

  if (!user) {
    return { configured: true, supabase, user: null, profile: null, roles: [] };
  }

  const [profileRes, rolesRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("user_roles")
      .select("university_id, roles(slug)")
      .eq("user_id", user.id),
  ]);

  const profile = (profileRes.data as ProfileRow | null) ?? null;

  const roles: RoleAssignment[] = [];
  if (Array.isArray(rolesRes.data)) {
    for (const row of rolesRes.data as Array<{
      university_id: string | null;
      roles: { slug: string } | { slug: string }[] | null;
    }>) {
      const related = row.roles;
      const slug = Array.isArray(related) ? related[0]?.slug : related?.slug;
      if (slug) {
        roles.push({ slug, universityId: row.university_id ?? null });
      }
    }
  }

  return { configured: true, supabase, user, profile, roles };
}

export function hasRole(
  session: SessionContext,
  roleSlugs: readonly string[],
): boolean {
  return session.roles.some((role) => roleSlugs.includes(role.slug));
}

export function isAdminSession(session: SessionContext): boolean {
  return hasRole(session, ["administrator", "global_moderator"]);
}

export function isModeratorSession(session: SessionContext): boolean {
  return hasRole(session, [
    "administrator",
    "global_moderator",
    "university_moderator",
  ]);
}
