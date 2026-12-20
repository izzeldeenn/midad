# Database — مِداد MIDĀD

PostgreSQL schema managed through sequential SQL migrations in `supabase/migrations/`. All user-facing tables have Row Level Security enabled.

## Applying migrations

Migrations must run in order:

1. `0001_identity_schema.sql` — extensions, enums, tables, indexes, shared triggers.
2. `0002_roles_rls_functions.sql` — role catalogue, helper functions, RPCs, RLS policies, new-user trigger.
3. `0003_storage.sql` — `avatars` bucket and storage policies.
4. `0004_artworks_schema.sql` — profile skills/links, artwork categories, artworks, media, tags, privacy enum, RLS and public read RPCs.
5. `0005_artwork_storage.sql` — private `artworks` bucket and storage policies.
6. `0006_community_schema.sql` — posts, post media, comments, reactions, bookmarks, follows, reports, moderation actions, community RPCs, RLS and grants.
7. `0007_community_storage.sql` — private `posts` bucket and storage policies.
8. `0008_challenges_critique_schema.sql` — challenges, submissions, votes, achievements, critique requests/critiques, extended report targets, RPCs and RLS (Phase 5).
9. `0009_exhibitions_ambassadors_schema.sql` — digital exhibitions, exhibition artworks, department ambassadors, first-artwork/exhibition achievements, RPCs and RLS (Phase 5).
10. `0010_learning_schema.sql` — learning paths, courses, lessons, resources, progress, bookmarks, ratings, learning achievements, RPCs and RLS (Phase 6).
11. `0011_learning_storage.sql` — private `learning` bucket and storage policies.
12. `0012_marketplace_schema.sql` — products, product media, product inquiries, seller RPCs, product report target and moderation archiving, RLS (Phase 6).
13. `0013_marketplace_storage.sql` — private `products` bucket and storage policies.
14. `0014_collaboration_schema.sql` — collaboration projects, required skills, applications, members, RPCs and RLS (Phase 6).
15. `0015_events_games_schema.sql` — community events, event media, event registrations, art game scores, leaderboard/registration RPCs, achievements and RLS (Phase 6).
16. `0016_events_storage.sql` — private `events` bucket and storage policies.
17. `0017_post_video_url.sql` — optional external YouTube/Vimeo `video_url` on posts, constraint and updated feed/detail RPCs.
18. `seed.sql` — initial university/faculty/department data (artwork categories are seeded inside migration `0004`; achievements are seeded inside migrations `0008`, `0009` and `0010`).

Use the Supabase SQL Editor or CLI (`supabase db push` / `supabase db reset`). Keep migrations idempotent where practical (`if not exists`, `create or replace`, `drop policy if exists`) and add new files for later changes.

## Enums

- `membership_type`: `student`, `graduate`, `artist`, `educator`, `organization`.
- `verification_status`: `pending`, `approved`, `rejected`.
- `privacy_level`: `public`, `unlisted`, `private`.

## Tables (Phase 1–3, 5–6)

### Academic structure

| Table | Key columns | Notes |
| --- | --- | --- |
| `universities` | `id uuid`, `slug`, `name_ar`, `name_en`, `city`, `logo_url`, `is_active` | Public read of active rows; admin write. |
| `faculties` | `id`, `university_id → universities`, `slug`, names | Unique `(university_id, slug)`. |
| `departments` | `id`, `faculty_id → faculties`, `slug`, names | Unique `(faculty_id, slug)`. |

### Identity

| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id → auth.users` (PK, cascade), `username` unique, `display_name`, `bio`, `avatar_url`, `cover_url`, `locale`, academic FKs, `is_public`, `show_university`, `skills text[]`, `external_links jsonb`, timestamps | Username regex `^[a-z0-9_]{3,30}$`. Skills capped at 20; external links array capped at 6. Trigger validates that department → faculty → university match and auto-fills parents. Updated-at trigger. |
| `memberships` | `id`, `user_id → profiles`, `type membership_type`, `is_primary`, `verified_at` | Unique `(user_id, type)`; partial unique index ensures one primary membership per user. |
| `roles` | `id`, `slug` unique, names/descriptions | Seeded with 8 roles: member, verified_student, graduate, artist, educator, university_moderator, global_moderator, administrator. |
| `user_roles` | `id`, `user_id`, `role_id`, `university_id` nullable, `granted_by`, `granted_at` | Unique index `(user_id, role_id, university_id) NULLS NOT DISTINCT`. `university_id` scopes university moderators. |
| `verification_requests` | `id`, `user_id`, academic FKs, `academic_year`, `method`, `proof_url`, `note`, `status`, `reviewed_by`, `reviewed_at`, `review_note` | Partial unique index: one `pending` request per user. Trigger validates academic consistency. |
| `audit_logs` | `id`, `actor_id → auth.users`, `action`, `entity_type`, `entity_id`, `metadata jsonb`, `created_at` | Admin read/insert; moderation RPC writes entries. |

### Artworks & portfolio

| Table | Key columns | Notes |
| --- | --- | --- |
| `artwork_categories` | `id`, `slug` unique, `name_ar`, `name_en`, descriptions, `sort_order` | Seeded with 10 categories: painting, drawing, graphic_design, interior_design, sculpture, photography, 3d_art, animation, crafts, other. |
| `artworks` | `id`, `user_id → profiles` (cascade), `category_id → artwork_categories`, `title`, `description`, `year`, `materials`, `visibility privacy_level`, timestamps | Owner-only writes. Title 2–140, description ≤ 3000, materials ≤ 160, year 1000–2100. Updated-at trigger. |
| `artwork_media` | `id`, `artwork_id → artworks` (cascade), `storage_path` unique, `position` | Up to 6 images enforced in the app/action; ordered by `position`. |
| `tags` | `id`, `name` unique | Normalized lowercase; 1–30 chars. |
| `artwork_tags` | `artwork_id → artworks`, `tag_id → tags`, PK `(artwork_id, tag_id)` | Cascade on both sides. |

### Community

| Table | Key columns | Notes |
| --- | --- | --- |
| `posts` | `id`, `user_id → profiles` (cascade), `artwork_id → artworks` (set null), `category_id → artwork_categories` (set null), `body`, `video_url`, `visibility privacy_level`, timestamps | Owner-only writes. Body ≤ 2000 chars; app requires text, ≥ 1 image or a video link. `video_url` is nullable and constrained to canonical `https://` YouTube/Vimeo URLs (≤ 500 chars); video files are not stored. Trigger validates that a linked `artwork_id` belongs to the post author. Updated-at trigger. |
| `post_media` | `id`, `post_id → posts` (cascade), `storage_path` unique, `position` | Up to 4 images enforced in the action; ordered by `position`. |
| `comments` | `id`, `post_id → posts` (cascade), `user_id → profiles` (cascade), `body`, `created_at` | Body trimmed 1–1000 chars. Immutable (no update policy); author can delete own comment. |
| `reactions` | `id`, `post_id → posts` (cascade), `user_id → profiles` (cascade), `kind` (`like`), `created_at` | Unique `(post_id, user_id, kind)`. |
| `bookmarks` | `user_id → profiles` (cascade), `post_id → posts` (cascade), `created_at` | PK `(user_id, post_id)`. |
| `follows` | `follower_id → profiles` (cascade), `following_id → profiles` (cascade), `created_at` | PK `(follower_id, following_id)`, check prevents self-follow. |
| `reports` | `id`, `reporter_id → profiles` (set null), `target_type` (`post`/`comment`/`artwork`/`profile`/`challenge`/`challenge_submission`/`critique`/`product`), `target_id`, `reason` (`spam`/`harassment`/`copyright`/`inappropriate`/`other`), `details`, `status` (`open`/`reviewed`/`resolved`/`dismissed`), `reviewed_by`, `reviewed_at`, `resolution_note`, `created_at` | Partial unique index allows one `open` report per reporter/target. Details and note ≤ 500 chars. |
| `moderation_actions` | `id`, `moderator_id`, `report_id → reports` (set null), `target_type`, `target_id`, `action`, `note`, `created_at` | Append-only moderation log; only moderators can read/insert. |

### Challenges, critique & achievements (Phase 5)

| Table | Key columns | Notes |
| --- | --- | --- |
| `challenges` | `id`, `created_by → profiles` (cascade), `university_id → universities` (set null), `category_id → artwork_categories` (set null), `title`, `description`, `rules`, `status` (`draft`/`open`/`voting`/`closed`), `starts_at`, `submissions_deadline_at`, `voting_deadline_at`, `max_votes_per_user` (1–10), timestamps | Drafts visible only to managers. Only scoped moderators can create (`can_moderate_university`); global challenges require global staff. Status transitions go through `set_challenge_status`. |
| `challenge_submissions` | `id`, `challenge_id → challenges` (cascade), `user_id → profiles` (cascade), `artwork_id → artworks` (cascade), `statement`, `created_at` | Unique `(challenge_id, user_id)` and `(challenge_id, artwork_id)`. Entries require an owned `public` artwork on a public profile while the challenge is open; enforced by RPC and RLS. |
| `challenge_votes` | `id`, `challenge_id → challenges` (cascade), `submission_id → challenge_submissions` (cascade), `voter_id → profiles` (cascade), `created_at` | Unique `(submission_id, voter_id)`. Max votes per user enforced in `toggle_challenge_vote`; no self-votes; voting only in `voting` status before the voting deadline. |
| `achievements` | `id`, `slug` unique, `name_ar`, `name_en`, `description_ar`, `description_en` | Seeded catalogue: `first_challenge_entry`, `challenge_participant`, `challenge_winner`, `helpful_critique`, `first_artwork`, `exhibition_featured`, plus Phase 6: `learning_contributor`, `active_member`, `event_organizer`, `game_player`, `game_master`. Public read. |
| `user_achievements` | `id`, `user_id → profiles` (cascade), `achievement_id → achievements` (cascade), `reference_id` (challenge/critique context), `awarded_at` | Unique award index with `coalesce(reference_id, zero-uuid)`. Written only by `award_achievement` inside definer RPCs; read via `get_user_achievements`. |
| `critique_requests` | `id`, `artwork_id → artworks` (cascade), `user_id → profiles` (cascade), `focus` (`overall`/`composition`/`color`/`technique`/`idea`), `note`, `status` (`open`/`closed`), `closed_at`, timestamps | Partial unique index allows one `open` request per artwork; only the artwork owner can open one. |
| `artwork_critiques` | `id`, `request_id → critique_requests` (cascade), `artwork_id → artworks` (cascade), `user_id → profiles` (cascade), `axis` (`general`/`composition`/`color`/`technique`/`idea`), `body`, `helpful_marked_at`, `created_at` | Body trimmed 1–1500 chars. Only the artwork owner can mark helpful (awards `helpful_critique`); author or moderators can delete. |

### Exhibitions & department ambassadors (Phase 5)

| Table | Key columns | Notes |
| --- | --- | --- |
| `exhibitions` | `id`, `created_by → profiles` (cascade), `university_id → universities` (set null), `title`, `description`, `curator_note`, `status` (`draft`/`published`/`archived`), `starts_at`, `ends_at`, timestamps | Drafts visible only to managers. Only scoped moderators create university exhibitions; global exhibitions require global staff. Status transitions go through `set_exhibition_status`. Dates require `ends_at > starts_at` when both are set. |
| `exhibition_artworks` | `id`, `exhibition_id → exhibitions` (cascade), `artwork_id → artworks` (cascade), `added_by → profiles` (cascade), `sort_order`, `created_at` | Unique `(exhibition_id, artwork_id)`. Only public artworks on public profiles can be curated; duplicates are rejected; ordering is by `sort_order` then `created_at`. |
| `department_ambassadors` | `id`, `user_id → profiles` (cascade), `department_id → departments` (cascade), `bio`, `term_start`, `term_end`, `is_active`, `appointed_by → profiles` (set null), timestamps | Unique `(user_id, department_id)`. Removal soft-deactivates (`is_active = false`); `term_end` must be null or ≥ `term_start`. Scoped appointments (`can_moderate_department`) write `audit_logs`. |

### Relationships

```text
auth.users 1 ── 1 profiles
profiles   * ── * memberships (type enum, primary flag)
profiles   * ── * roles (via user_roles, optional university scope)
profiles   1 ── * verification_requests
universities 1 ── * faculties 1 ── * departments
profiles  * ── 1 universities / faculties / departments (optional)
profiles   1 ── * artworks ── * artwork_media / tags (via artwork_tags)
profiles   1 ── * posts ── * post_media / comments / reactions / bookmarks
profiles   * ── * profiles (via follows follower_id/following_id)
profiles   * ── * reports (reporter_id / reviewed_by)
profiles   1 ── * exhibitions 1 ── * exhibition_artworks ── 1 artworks
profiles   * ── * department_ambassadors (user_id / appointed_by) ── 1 departments
profiles   1 ── * learning_paths 1 ── * courses 1 ── * lessons 1 ── * resources
profiles   * ── * lessons (via learning_progress / lesson_bookmarks / lesson_ratings)
profiles   1 ── * products ── * product_media / product_inquiries
profiles   1 ── * projects ── * project_skills / project_applications / project_members
profiles   1 ── * events ── * event_media / event_registrations
profiles   1 ── * game_scores
```

### Learning Hub (Phase 6)

| Table | Key columns | Notes |
| --- | --- | --- |
| `learning_paths` | `id`, `created_by → profiles` (cascade), `title`, `description`, `status` (`draft`/`published`/`archived`), timestamps | Drafts visible only to managers (`can_author_learning` + ownership/moderator). Creating a lesson awards `learning_contributor`. |
| `courses` | `id`, `path_id → learning_paths` (set null), `created_by → profiles` (cascade), `title`, `description`, `level` (`beginner`/`intermediate`/`advanced`), `status` (`draft`/`published`/`archived`), `sort_order`, timestamps | Visible only when published and (if linked) its path is published; authoring requires educator-level role/membership or moderator. |
| `lessons` | `id`, `course_id → courses` (cascade), `created_by → profiles` (cascade), `title`, `content`, `external_url`, `duration_minutes`, `sort_order`, timestamps | Requires content or an external URL. Visibility follows course/path publication. Trigger `lessons_award_learning_contributor` awards contributor achievement. |
| `resources` | `id`, `lesson_id → lessons` (cascade), `created_by → profiles` (cascade), `title`, `url`, `storage_path`, `created_at` | At least one of `url` or `storage_path`; stored files live in the private `learning` bucket under `learning/{user_id}/{lesson_id}/{uuid}.{ext}`. |
| `learning_progress` | `user_id → profiles` (cascade), `lesson_id → lessons` (cascade), `completed_at` | PK `(user_id, lesson_id)`; private to the learner. |
| `lesson_bookmarks` | `user_id → profiles` (cascade), `lesson_id → lessons` (cascade), `created_at` | PK `(user_id, lesson_id)`; private to the learner. |
| `lesson_ratings` | `user_id → profiles` (cascade), `lesson_id → lessons` (cascade), `rating` (1–5), timestamps | PK `(user_id, lesson_id)`; private to the learner, aggregated in lesson detail. |

### Marketplace (Phase 6)

No payments or orders are implemented in v1; buyers contact sellers through inquiries.

| Table | Key columns | Notes |
| --- | --- | --- |
| `products` | `id`, `created_by → profiles` (cascade), `title`, `description`, `product_type` (`artwork`/`print`/`craft`/`service`/`material`/`other`), `price numeric(12,2)` (≥ 0), `status` (`draft`/`published`/`sold_out`/`archived`), timestamps | Drafts visible only to owner/moderators; published and sold-out are public. Reported products are archived by `review_report`. |
| `product_media` | `id`, `product_id → products` (cascade), `storage_path`, `position`, `created_at` | Images live in the private `products` bucket under `products/{user_id}/{product_id}/{uuid}.{ext}`. |
| `product_inquiries` | `id`, `product_id → products` (cascade), `buyer_id → profiles` (cascade), `message`, `created_at` | Readable by buyer, seller and moderators; only submitted on viewable products. |

### Collaboration (Phase 6)

| Table | Key columns | Notes |
| --- | --- | --- |
| `projects` | `id`, `created_by → profiles` (cascade), `title`, `description`, `status` (`draft`/`open`/`in_progress`/`completed`/`cancelled`), `max_members` (1–50), `deadline date`, timestamps | Drafts hidden; creating a project with status `open`/`in_progress` awards `active_member`. Owner is auto-added as `owner` member by trigger. |
| `project_skills` | `id`, `project_id → projects` (cascade), `name`, `created_at` | Unique `(project_id, lower(trim(name)))`. |
| `project_applications` | `id`, `project_id → projects` (cascade), `applicant_id → profiles` (cascade), `message`, `status` (`pending`/`accepted`/`rejected`/`withdrawn`), `reviewed_by`, `reviewed_at`, `created_at` | Unique `(project_id, applicant_id)`. Submitted while project is `open`; reviewed by owner/moderators through `review_project_application`, which fills capacity and moves the project to `in_progress`. |
| `project_members` | `project_id → projects` (cascade), `user_id → profiles` (cascade), `role` (`owner`/`member`), `joined_at` | PK `(project_id, user_id)`; members can be viewed for visible projects. |

### Events & art games (Phase 6)

| Table | Key columns | Notes |
| --- | --- | --- |
| `events` | `id`, `created_by → profiles` (cascade), `university_id → universities` (set null), `title`, `description`, `location`, `starts_at`, `ends_at` (> starts_at if set), `capacity` (1–5000 or null), `status` (`draft`/`published`/`cancelled`/`archived`), timestamps | Drafts/cancelled hidden from public reads. Publishing awards `event_organizer`. |
| `event_media` | `id`, `event_id → events` (cascade), `storage_path`, `position`, `created_at` | Images live in the private `events` bucket under `events/{user_id}/{event_id}/{uuid}.{ext}`. |
| `event_registrations` | `event_id → events` (cascade), `user_id → profiles` (cascade), `created_at` | PK `(event_id, user_id)`. Registered via `register_for_event` (capacity and start-time checks, awards `active_member`); cancelled via `cancel_event_registration`. |
| `game_scores` | `id`, `user_id → profiles` (cascade), `game_key` (`color_master`/`composition_challenge`/`shape_puzzle`/`art_quiz`), `score` (0–1000), `created_at` | Scores are private to the player; public leaderboard via `get_game_leaderboard` respects private profiles. Written only through `record_game_score`, which awards `game_player` and `game_master` at ≥ 800. |

## Functions & triggers

| Object | Purpose |
| --- | --- |
| `set_updated_at()` | Trigger function updating `profiles.updated_at`. |
| `validate_profile_affiliation()` | Ensures profile department/faculty/university hierarchy is consistent before insert/update. |
| `validate_verification_affiliation()` | Same validation for verification requests. |
| `handle_new_user()` | `AFTER INSERT ON auth.users` trigger: creates profile (with unique username fallback), initial primary membership from metadata, and `member` role. |
| `has_any_role(text[], uuid)` | SECURITY DEFINER helper checking role slugs for a user (defaults to `auth.uid()`). |
| `is_admin(uuid)` | True for `administrator` or `global_moderator`. |
| `is_moderator(uuid)` | True for admins, global moderators, or university moderators. |
| `can_moderate_university(uuid, uuid)` | Global staff or university moderator scoped to that university. |
| `is_profile_public(uuid)` | Used by membership SELECT policy. |
| `is_username_available(text)` | Signup-time availability check callable by anon/authenticated. |
| `get_public_profile(text)` | Public profile read RPC; masks academic fields when `show_university = false`; only returns `is_public = true` profiles. Includes `skills` and `external_links`. |
| `is_artwork_public(uuid)` | True when an artwork is public and its author profile is public. |
| `can_access_artwork_media(text, text)` | Storage-policy helper mapping `{owner_id}/{artwork_id}/...` paths to accessible artworks: owner always, or public/unlisted on a public profile. |
| `get_artwork_detail(uuid)` | Artwork detail read RPC returning category, author, ordered media paths and tag names; allows owner always, or public/unlisted works on public profiles. Used for direct share links and private previews. |
| `set_my_memberships(membership_type[])` | Safely replaces unverified memberships, preserves verified ones, sets primary (prefers `student`). |
| `review_verification_request(uuid, verification_status, text)` | Atomic moderator review: scope check, status update, grants `verified_student` role + verified student membership + official academic profile on approval, writes `audit_logs`. |
| `validate_post_artwork_owner()` | Trigger ensuring a post's linked `artwork_id` belongs to `posts.user_id`. |
| `can_view_post(uuid)` | True when the viewer is the post owner or the post is public/unlisted on a public profile; used by comments/post_media RLS and interaction RPCs. |
| `can_access_post_media(text, text)` | Storage-policy helper mapping `{owner_id}/{post_id}/...` paths: owner always, or public/unlisted posts on public profiles. |
| `get_feed_posts(integer, integer, text, text, boolean, boolean)` | Bounded feed/search RPC (limit clamped 1–30) with category filter, `following_only`, `bookmarked_only`, `video_url`, media JSON, counts, viewer reaction/bookmark/follow flags and linked artwork preview. |
| `get_post_detail(uuid)` | Single-post detail RPC with `video_url`, respecting post visibility and profile privacy; used for direct links and private previews. |
| `get_post_comments(uuid)` | Returns comments with author summary for a viewable post (≤ 200 rows). |
| `search_public_profiles(text, integer, integer)` | Searches public profiles by username/display name/bio (limit clamped 1–30). |
| `search_artworks(text, integer, integer)` | Searches viewer-visible artworks by title/description/materials/tags (limit clamped 1–30). |
| `get_profile_follow_info(uuid)` | Returns follower/following counts and viewer-following flag for a public profile or the viewer's own. |
| `toggle_post_reaction(uuid)` | Authenticated toggle of a `like` on a viewable post; returns `(reacted, reaction_count)`. |
| `toggle_post_bookmark(uuid)` | Authenticated toggle of a saved post on a viewable post; returns `bookmarked`. |
| `toggle_follow(uuid)` | Authenticated toggle of following a public profile (no self-follow); returns `(following, follower_count)`. |
| `get_moderation_reports(text, integer)` | Moderator-only list of reports with target preview/author and reporter (limit clamped 1–100). |
| `review_report(uuid, text, text)` | Moderator-only report decision (`dismiss`, `resolve`, `remove_content`); removing a post/comment deletes it, an artwork is made private, a profile is made non-public, a challenge is closed, a submission/critique is deleted, and a product is archived; records `moderation_actions` and `audit_logs`. |
| `can_view_artwork(uuid)` | True when the viewer owns the artwork or it is public/unlisted on a public profile; used by critique RLS and RPCs. |
| `can_manage_challenge(uuid)` / `can_view_challenge(uuid)` | Manager = challenge creator or scoped moderator; viewable = published (non-draft) or manageable. Used by challenge/submission RLS and RPCs. |
| `award_achievement(uuid, text, uuid)` | Internal-only helper (no client grant) inserting a deduped `user_achievements` row from the slug catalogue. |
| `get_challenges(text, integer)` | Bounded challenge list (limit clamped 1–60) with counts, viewer-submitted and manager flags; drafts only for managers. |
| `get_challenge_detail(uuid)` | Single-challenge detail with the same visibility rules. |
| `get_challenge_submissions(uuid)` | Entries with author, artwork cover path, vote counts and viewer flags; only publicly visible artworks (or own). |
| `submit_challenge_entry(uuid, uuid, text)` | Validates open window, ownership, public visibility/profile and category; awards participation achievements; returns submission id. |
| `withdraw_challenge_submission(uuid)` | Deletes the caller's entry while entries are open. |
| `toggle_challenge_vote(uuid)` | Bounded voting toggle in `voting` status; enforces no self-votes and `max_votes_per_user`; returns `(voted, vote_count, viewer_vote_count)`. |
| `set_challenge_status(uuid, text)` | Manager-only transitions `draft→open`, `open→voting`, `open/voting→closed`; closing awards `challenge_winner` to top-voted entries (ties included) and writes `audit_logs`. |
| `get_user_achievements(uuid)` | Achievements for a profile visible to self/public/moderators. |
| `get_critique_request(uuid)` / `get_artwork_critiques(uuid)` | Latest critique request (open preferred) and its critiques for a viewable artwork. |
| `create_critique_request(uuid, text, text)` / `close_critique_request(uuid)` | Owner-only open/close of a critique request (one open per artwork). |
| `add_artwork_critique(uuid, text, text)` | Adds a structured critique to an open request on a viewable artwork; returns its id. |
| `toggle_critique_helpful(uuid)` / `delete_artwork_critique(uuid)` | Owner-only helpful toggle (awards `helpful_critique`); author/moderator deletion. |
| `can_manage_exhibition(uuid)` / `can_view_exhibition(uuid)` | Manager = exhibition creator or moderator scoped to its university (global staff for global exhibitions); viewable = published/archived or manageable. |
| `award_first_artwork_achievement()` | Trigger on `artworks` insert awarding `first_artwork` (reference null). |
| `get_exhibitions(text, integer)` | Bounded exhibition list (limit clamped 1–60) with cover path, public artwork count, university names and manager flag; drafts only for managers. |
| `get_exhibition_detail(uuid)` | Single-exhibition detail with the same visibility rules. |
| `get_exhibition_artworks(uuid)` | Ordered artworks in a viewable exhibition with author, category and cover path; non-public artworks only for their owner or managers. |
| `add_exhibition_artwork(uuid, uuid, integer)` / `remove_exhibition_artwork(uuid, uuid)` | Manager-only curation; only public artworks on public profiles; adding to a published exhibition awards `exhibition_featured` (reference = exhibition); duplicates rejected. |
| `set_exhibition_status(uuid, text)` | Manager-only transitions `draft→published`, `published→archived`, `archived→published`; publishing requires at least one public artwork, awards `exhibition_featured` to owners and writes `audit_logs`. |
| `can_moderate_department(uuid)` | Global staff or university moderator scoped to the department's university (department → faculty → university). |
| `get_department_ambassadors(uuid, uuid, boolean, integer)` | Bounded active-ambassador list for public profiles; inactive rows visible only to scoped moderators when `p_include_inactive` is true. |
| `get_profile_ambassadors(uuid)` | Active ambassador appointments for a profile, gated by public profile / self / scoped moderator. |
| `appoint_department_ambassador(uuid, uuid, text, date)` / `remove_department_ambassador(uuid)` | Scoped-moderator appointment reactivation/creation with bio and optional term end; removal soft-deactivates (`is_active = false`); both write `audit_logs`. |
| `award_learning_contributor()` | Trigger on `lessons` insert awarding `learning_contributor` to the lesson author. |
| `can_author_learning(uuid)` | True for educators (role or membership type), admins, global moderators and university moderators. |
| `can_manage_learning_path(uuid)` / `can_manage_course(uuid)` / `can_manage_lesson(uuid)` | Manager = creator/moderator with authoring rights. |
| `can_view_learning_path(uuid)` / `can_view_course(uuid)` / `can_view_lesson(uuid)` | Public views require published status up the hierarchy (and published path when a course is linked); managers see drafts. |
| `can_manage_learning_media(text, text)` / `can_access_learning_media(text, text)` | Storage helpers for `learning/{user_id}/{lesson_id}/...`: manager insert/update/delete; read for owner or visible lesson. |
| `get_learning_paths(integer)` / `get_learning_path_detail(uuid)` | Published path list/detail (limit clamped) with course counts; drafts only for managers. |
| `get_courses(text, text, integer, integer, uuid)` / `get_course_detail(uuid)` | Course list/detail filtered by path, level, search and pagination; drafts hidden; lesson counts and viewer progress. |
| `get_course_lessons(uuid)` / `get_lesson_detail(uuid)` / `get_lesson_resources(uuid)` | Ordered lessons and resources for a viewable course; lesson detail aggregates rating average/count and viewer completion/bookmark/rating; hidden lessons return nothing. |
| `get_my_learning_bookmarks()` | Returns the caller's saved lessons with course metadata. |
| `can_manage_product(uuid)` / `can_view_product(uuid)` | Product manager = seller or moderator; viewable = published/sold_out or manageable. |
| `can_access_product_media(text)` / `can_manage_product_media(text)` | Storage helpers for `products/{user_id}/{product_id}/...`: readable for viewable products; write requires seller ownership. |
| `get_products(text, text, integer)` / `get_product_detail(uuid)` | Bounded public product browse/search (type filter, limit clamped) and detail with media and seller summary; drafts/archived hidden; manager flag. |
| `get_seller_products(text, integer)` / `get_product_inquiries(uuid)` | Seller storefront list for a public profile; inquiries readable only by buyer, seller and moderators. |
| `can_manage_project(uuid)` / `can_view_project(uuid)` / `is_project_member(uuid, uuid)` | Project manager = creator or moderator; viewable = non-draft or manageable; membership check by RPCs/RLS. |
| `award_project_owner_achievement()` / `add_project_owner_member()` | Triggers on `projects`: award `active_member` when status is open/in_progress; auto-insert owner into `project_members`. |
| `get_projects(text, integer)` / `get_project_detail(uuid)` / `get_project_skills(uuid)` / `get_project_members(uuid)` / `get_project_applications(uuid)` | Bounded project list/detail with skills and member counts; applications readable only by owner, applicant or moderators. |
| `apply_to_project(uuid, text)` / `review_project_application(uuid, text)` | Authenticated application on an `open` project (no duplicates/owner); owner/moderator accepts/rejects; accepting adds member, enforces `max_members`, and moves full/active projects to `in_progress`. |
| `can_manage_event(uuid)` / `can_view_event(uuid)` | Event manager = creator or moderator; viewable = non-draft or manageable. |
| `can_access_event_media(text)` / `can_manage_event_media(text)` | Storage helpers for `events/{user_id}/{event_id}/...`: readable for viewable events; write requires event ownership. |
| `award_event_organizer_achievement()` / `award_active_member_on_registration()` | Triggers: publishing an event awards `event_organizer`; event registration inserts award `active_member`. |
| `get_events(text, text, integer)` / `get_event_detail(uuid)` / `get_event_registrations(uuid)` | Bounded event list/detail (drafts hidden, filter by status/search); registrations readable to the registrant, event owner and moderators. |
| `register_for_event(uuid)` / `cancel_event_registration(uuid)` | Authenticated registration on a published non-started event with capacity check and duplicate protection; cancellation removes own registration. |
| `record_game_score(text, integer)` / `get_game_leaderboard(text, integer)` | Validates game key and score 0–1000, stores the score privately and awards `game_player`/`game_master` (≥ 800); leaderboard returns best public-profile score (or own row for private profiles), limit clamped 1–10 per game. |

All `SECURITY DEFINER` functions pin `search_path = public, pg_temp` and have `EXECUTE` revoked from `PUBLIC` then granted only to the API roles that need them.

## Row Level Security summary

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `universities` | anon/authenticated: active rows or admin | — | admin | admin |
| `faculties`, `departments` | public read | — | admin | admin |
| `profiles` | own or moderator | own (`id = auth.uid()`) | own or admin | — (account delete cascades from `auth.users`) |
| `memberships` | own, moderator, or public profile's memberships | own with `verified_at is null` | admin (users go through RPC) | own unverified or admin |
| `roles` | public read | — | admin | admin |
| `user_roles` | own or moderator | — | admin | admin |
| `verification_requests` | own or scoped moderator | own `pending` only | via RPC only | — |
| `audit_logs` | admin | admin | — | — |
| `artwork_categories` | public read | — | admin | admin |
| `artworks` | own, or public works on a public profile | own (`user_id = auth.uid()`) | own | own |
| `artwork_media` | owner, or public artwork on a public profile | artwork owner | artwork owner | artwork owner |
| `tags` | public read | any authenticated user | admin | admin |
| `artwork_tags` | owner, or public artwork on a public profile | artwork owner | — | artwork owner |
| `posts` | owner, or public posts on a public profile (unlisted/private via RPCs only) | own (`user_id = auth.uid()`) | own | own |
| `post_media` | when `can_view_post(post_id)` | post owner | post owner | post owner |
| `comments` | when `can_view_post(post_id)` | authenticated as self on viewable post | — | own |
| `reactions` | own or moderator | self on viewable post | — | own |
| `bookmarks` | own | self on viewable post | — | own |
| `follows` | follower or following (self relation) | self following a public profile, not self | — | follower |
| `reports` | reporter or moderator | reporter = self | moderator only | — |
| `moderation_actions` | moderator | moderator as self | — | — |
| `challenges` | published, or manager for drafts | scoped moderator as self (`can_moderate_university`) | manager | creator draft or admin |
| `challenge_submissions` | viewable challenge + publicly visible artwork (or own) | self on owned public artwork while open | — | self while open |
| `challenge_votes` | own or moderator | self while voting, not own entry | — | own |
| `achievements` | public read | — (seeded) | — | — |
| `user_achievements` | own, public profile, or moderator | — (RPCs only) | — | — |
| `critique_requests` | viewable artwork | artwork owner | artwork owner | — |
| `artwork_critiques` | viewable artwork | self on viewable artwork with open request | — (helpful via RPC) | own or moderator |
| `exhibitions` | published/archived, or manager for drafts | scoped moderator as self (`can_moderate_university`) | manager | creator draft or admin |
| `exhibition_artworks` | viewable exhibition + public artwork (or own/manager) | manager as self on public artwork | — | manager |
| `department_ambassadors` | own, active public-profile rows, or scoped moderator | scoped moderator as self (`can_moderate_department`) | scoped moderator as self | admin |
| `learning_paths` | published, or manager for drafts | authoring roles as self (`can_author_learning`) | manager | creator/moderator |
| `courses` | published with visible path, or manager | authoring roles as self | manager | creator/moderator |
| `lessons` | published course/path visible, or manager | authoring roles as self | manager | creator/moderator |
| `resources` | visible lesson (or manager) | lesson manager | lesson manager | lesson manager |
| `learning_progress`, `lesson_bookmarks`, `lesson_ratings` | own only | self on a viewable lesson | own (ratings) | own |
| `products` | published/sold-out, or manager | self as seller | seller or moderator | seller or moderator |
| `product_media` | viewable product (or manager) | product seller | product seller | product seller |
| `product_inquiries` | buyer, seller or moderator | buyer as self on viewable product | — | — |
| `projects` | non-draft, or manager | self as creator | creator or moderator | creator or moderator |
| `project_skills` | viewable project (or manager) | project manager | project manager | project manager |
| `project_applications` | project manager, applicant, or moderator | self on `open` viewable project | — (review via RPC) | applicant while pending / manager |
| `project_members` | viewable project members (or own row) | — (owner trigger/accept RPC only) | — | owner/moderator |
| `events` | published (and visible non-draft statuses), or manager | self as creator | creator or moderator | creator or moderator |
| `event_media` | viewable event (or manager) | event owner | event owner | event owner |
| `event_registrations` | own, event owner, moderator | — (via RPC only) | — | own (via RPC) |
| `game_scores` | own only | — (via `record_game_score` RPC) | — | — |
| `achievements` | public read | — (seeded) | — | — |
| `user_achievements` | own, public profile, or moderator | — (RPCs only) | — | — |

Storage: `avatars` bucket is public-read for signed-in/anon users; authenticated users can insert/update/delete only under `avatars/{auth.uid()}/...`. The `artworks` bucket is private; media paths follow `artworks/{auth.uid()}/{artwork_id}/{random}.webp` and are readable only when `can_access_artwork_media` allows it (owner always; public/unlisted media on public profiles). The `posts` bucket is private; paths follow `posts/{auth.uid()}/{post_id}/{random}.webp` and are readable only when `can_access_post_media` allows it (owner always; public/unlisted posts on public profiles); inserts require the post id to belong to `auth.uid()`. The Phase 6 buckets are private: `learning` follows `learning/{auth.uid()}/{lesson_id}/{random}.{ext}` (10 MB; PDF and images) and reads require a visible lesson or ownership; `products` follows `products/{auth.uid()}/{product_id}/{random}.webp` and `events` follows `events/{auth.uid()}/{event_id}/{random}.webp` (5 MB each; images only), with reads limited to viewable resources or their owners/managers. All image buckets verify file signatures and re-encode to WebP via Sharp.

## Seed data

`seed.sql` inserts Helwan University with Faculties of Fine Arts, Applied Arts and Art Education plus representative departments. It is idempotent (`on conflict do update`). Administrative staff can rename/add data later via SQL or a future admin UI.

## Testing

The Phase 1–3 + 5 + 6 checklist is now automated in executable form:

```bash
bash scripts/test-rls.sh
```

This starts a disposable local PostgreSQL 16 cluster, loads `supabase/tests/stub_supabase.sql`, applies all migrations, and runs `supabase/tests/rls_test.sql` against roles `anon` and `authenticated` (rolled back at the end). CI runs it on every push/PR. See [`supabase/tests/README.md`](../supabase/tests/README.md) for coverage and the staging Supabase verification steps.

Covered invariants:

- RLS enabled on every `public` table.
- Public profile RPC masks hidden academic fields; private profiles and their memberships are hidden; direct `profiles` reads are self/moderator only.
- Users cannot change other profiles, self-grant roles, insert verified memberships or review verification requests; scoped university moderators can approve only their own university and approval writes `audit_logs`.
- Artwork ownership, `public`/`unlisted`/`private` visibility via table reads and `get_artwork_detail`, public-profile requirement, media metadata RLS and `search_artworks` scoping.
- Community post/comment visibility, feed exclusion of unlisted/private/private-profile posts, linked-artwork ownership trigger, reactions/bookmarks/follows RPC checks and bookmark privacy.
- Phase 5 challenges & critique: moderator-only creation, draft hiding, submission rules (owned public artwork, category match, public profile), withdraw/resubmit, bounded voting with vote limits and no self-votes, winner awards on close, and critique requests (one open per artwork, helpful marking + achievement, owner/author deletion rules).
- Phase 5 exhibitions & ambassadors: scoped moderator creation, draft hiding, public-artwork-only curation, duplicate rejection, publish/archive/republish transitions, empty publish rejection, `exhibition_featured` awards, private-artwork hiding from public RPCs, ambassador scope enforcement, soft deactivation, private-profile gating and inactive row visibility.
- Phase 6 learning, marketplace, collaboration, events & games: learning authoring permissions, draft path/course/lesson hiding, resources and saved bookmarks/progress/ratings privacy, `learning_contributor`; product draft hiding, inquiry privacy and report-driven archiving; project auto-owner membership, application duplicates/review authorization and capacity/in-progress transitions; event draft hiding, registration capacity/status checks, cancellation and `event_organizer`/`active_member` awards; game score key/range validation, achievement awards and private-profile leaderboard filtering; `learning`/`products`/`events` storage policies.
- Report visibility/duplicates, moderator-only review, content removal and moderation/audit logging.
- Storage folder ownership for `avatars`, `artworks`, `posts`, `learning`, `products` and `events`, owned resource requirement, and private object reads denied to anon/other users.
- Account deletion cascades from `auth.users` to profile, artworks, posts and related Phase 6 rows.

Phase 4 introduced no schema migration (security headers, policies, rate limiting and ops scripts only). Phase 5 adds migrations `0008` and `0009`; `apply_phase5.sql` contains both Phase 5 increments for projects that already applied Phase 3. Phase 6 adds migrations `0010`–`0016`; `apply_all.sql` now covers `0001`–`0016` plus seed, and `apply_phase6.sql` contains the Phase 6 increments for projects that already applied Phase 5.
