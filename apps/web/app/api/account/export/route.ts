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
    challengesRes,
    submissionsRes,
    votesRes,
    critiqueRequestsRes,
    critiquesRes,
    achievementsRes,
    exhibitionsRes,
    ambassadorsRes,
    learningPathsRes,
    coursesRes,
    lessonsRes,
    resourcesRes,
    learningProgressRes,
    lessonBookmarksRes,
    lessonRatingsRes,
    productsRes,
    productInquiriesRes,
    projectsRes,
    projectApplicationsRes,
    projectMembersRes,
    eventsRes,
    eventRegistrationsRes,
    gameScoresRes,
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
          "id, artwork_id, category_id, body, video_url, visibility, created_at, updated_at, post_media(storage_path, position)",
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
      supabase
        .from("challenges")
        .select(
          "id, university_id, category_id, title, description, rules, status, starts_at, submissions_deadline_at, voting_deadline_at, max_votes_per_user, created_at, updated_at",
        )
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("challenge_submissions")
        .select("id, challenge_id, artwork_id, statement, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("challenge_votes")
        .select("challenge_id, submission_id, created_at")
        .eq("voter_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("critique_requests")
        .select("id, artwork_id, focus, note, status, closed_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("artwork_critiques")
        .select("id, request_id, artwork_id, axis, body, helpful_marked_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_user_achievements", { p_user_id: user.id }),
      supabase
        .from("exhibitions")
        .select(
          "id, university_id, title, description, curator_note, status, starts_at, ends_at, created_at, updated_at",
        )
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("department_ambassadors")
        .select("id, department_id, bio, term_start, term_end, is_active, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("learning_paths")
        .select("id, title, description, status, created_at, updated_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("courses")
        .select("id, path_id, title, description, level, status, sort_order, created_at, updated_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("lessons")
        .select("id, course_id, title, content, external_url, duration_minutes, sort_order, created_at, updated_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("resources")
        .select("id, lesson_id, title, url, storage_path, created_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("learning_progress")
        .select("lesson_id, completed_at")
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false }),
      supabase
        .from("lesson_bookmarks")
        .select("lesson_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("lesson_ratings")
        .select("lesson_id, rating, created_at, updated_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("products")
        .select("id, title, description, product_type, price, status, created_at, updated_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("product_inquiries")
        .select("id, product_id, message, created_at")
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("projects")
        .select("id, title, description, status, max_members, deadline, created_at, updated_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_applications")
        .select("id, project_id, message, status, reviewed_at, created_at")
        .eq("applicant_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_members")
        .select("project_id, role, joined_at")
        .eq("user_id", user.id)
        .order("joined_at", { ascending: false }),
      supabase
        .from("events")
        .select("id, university_id, title, description, location, starts_at, ends_at, capacity, status, created_at, updated_at")
        .eq("created_by", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("event_registrations")
        .select("event_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("game_scores")
        .select("game_key, score, created_at")
        .eq("user_id", user.id)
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
    challenges_created: challengesRes.data ?? [],
    challenge_submissions: submissionsRes.data ?? [],
    challenge_votes: votesRes.data ?? [],
    critique_requests: critiqueRequestsRes.data ?? [],
    critiques: critiquesRes.data ?? [],
    achievements: achievementsRes.data ?? [],
    exhibitions_curated: exhibitionsRes.data ?? [],
    department_ambassadors: ambassadorsRes.data ?? [],
    learning_paths_created: learningPathsRes.data ?? [],
    courses_created: coursesRes.data ?? [],
    lessons_created: lessonsRes.data ?? [],
    lesson_resources: resourcesRes.data ?? [],
    learning_progress: learningProgressRes.data ?? [],
    lesson_bookmarks: lessonBookmarksRes.data ?? [],
    lesson_ratings: lessonRatingsRes.data ?? [],
    products: productsRes.data ?? [],
    product_inquiries: productInquiriesRes.data ?? [],
    projects_created: projectsRes.data ?? [],
    project_applications: projectApplicationsRes.data ?? [],
    project_memberships: projectMembersRes.data ?? [],
    events_created: eventsRes.data ?? [],
    event_registrations: eventRegistrationsRes.data ?? [],
    game_scores: gameScoresRes.data ?? [],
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
