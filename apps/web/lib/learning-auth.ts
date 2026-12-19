import "server-only";
import type { SessionContext } from "@/lib/session";

const AUTHOR_ROLE_SLUGS = [
  "educator",
  "administrator",
  "global_moderator",
  "university_moderator",
];

export async function canAuthorLearning(
  session: SessionContext,
): Promise<boolean> {
  if (
    session.roles.some((role) => AUTHOR_ROLE_SLUGS.includes(role.slug))
  ) {
    return true;
  }
  if (!session.supabase || !session.user) return false;
  const { data } = await session.supabase
    .from("memberships")
    .select("id")
    .eq("user_id", session.user.id)
    .eq("type", "educator")
    .maybeSingle();
  return Boolean(data);
}
