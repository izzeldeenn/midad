import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const [
    profileRes,
    membershipsRes,
    rolesRes,
    verificationRes,
    artworksRes,
    postsRes,
    commentsRes,
    reactionsRes,
    bookmarksRes,
    followsRes,
  ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("memberships")
        .select("type, is_primary, verified_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("user_roles")
        .select("university_id, granted_at, roles(slug)")
        .eq("user_id", user.id),
      supabase
        .from("verification_requests")
        .select(
          "id, university_id, faculty_id, department_id, academic_year, method, note, status, reviewed_at, review_note, created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("artworks")
        .select(
          "id, category_id, title, description, year, materials, visibility, created_at, updated_at, artwork_categories(slug, name_ar, name_en), artwork_media(storage_path, position), artwork_tags(tags(name))",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("posts")
        .select(
          "id, artwork_id, category_id, body, visibility, created_at, updated_at, post_media(storage_path, position)",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("comments")
        .select("id, post_id, body, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("reactions")
        .select("post_id, kind, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("bookmarks")
        .select("post_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("follows")
        .select("following_id, created_at")
        .eq("follower_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const payload = {
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email ?? null,
      created_at: user.created_at,
    },
    profile: profileRes.data ?? null,
    memberships: membershipsRes.data ?? [],
    roles: rolesRes.data ?? [],
    verification_requests: verificationRes.data ?? [],
    artworks: artworksRes.data ?? [],
    posts: postsRes.data ?? [],
    comments: commentsRes.data ?? [],
    reactions: reactionsRes.data ?? [],
    bookmarks: bookmarksRes.data ?? [],
    following: followsRes.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="midad-data-export.json"',
      "Cache-Control": "no-store",
    },
  });
}
