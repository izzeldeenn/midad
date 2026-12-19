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
8. `seed.sql` — initial university/faculty/department data (artwork categories are seeded inside migration `0004`).

Use the Supabase SQL Editor or CLI (`supabase db push` / `supabase db reset`). Keep migrations idempotent where practical (`if not exists`, `create or replace`, `drop policy if exists`) and add new files for later changes.

## Enums

- `membership_type`: `student`, `graduate`, `artist`, `educator`, `organization`.
- `verification_status`: `pending`, `approved`, `rejected`.
- `privacy_level`: `public`, `unlisted`, `private`.

## Tables (Phase 1–3)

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
| `posts` | `id`, `user_id → profiles` (cascade), `artwork_id → artworks` (set null), `category_id → artwork_categories` (set null), `body`, `visibility privacy_level`, timestamps | Owner-only writes. Body ≤ 2000 chars (app requires text or ≥ 1 image). Trigger validates that a linked `artwork_id` belongs to the post author. Updated-at trigger. |
| `post_media` | `id`, `post_id → posts` (cascade), `storage_path` unique, `position` | Up to 4 images enforced in the action; ordered by `position`. |
| `comments` | `id`, `post_id → posts` (cascade), `user_id → profiles` (cascade), `body`, `created_at` | Body trimmed 1–1000 chars. Immutable (no update policy); author can delete own comment. |
| `reactions` | `id`, `post_id → posts` (cascade), `user_id → profiles` (cascade), `kind` (`like`), `created_at` | Unique `(post_id, user_id, kind)`. |
| `bookmarks` | `user_id → profiles` (cascade), `post_id → posts` (cascade), `created_at` | PK `(user_id, post_id)`. |
| `follows` | `follower_id → profiles` (cascade), `following_id → profiles` (cascade), `created_at` | PK `(follower_id, following_id)`, check prevents self-follow. |
| `reports` | `id`, `reporter_id → profiles` (set null), `target_type` (`post`/`comment`/`artwork`/`profile`), `target_id`, `reason` (`spam`/`harassment`/`copyright`/`inappropriate`/`other`), `details`, `status` (`open`/`reviewed`/`resolved`/`dismissed`), `reviewed_by`, `reviewed_at`, `resolution_note`, `created_at` | Partial unique index allows one `open` report per reporter/target. Details and note ≤ 500 chars. |
| `moderation_actions` | `id`, `moderator_id`, `report_id → reports` (set null), `target_type`, `target_id`, `action`, `note`, `created_at` | Append-only moderation log; only moderators can read/insert. |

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
```

Challenge, learning and marketplace tables are intentionally **not created yet**; they will be added as sequential migrations with their modules in later phases.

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
| `get_feed_posts(integer, integer, text, text, boolean, boolean)` | Bounded feed/search RPC (limit clamped 1–30) with category filter, `following_only`, `bookmarked_only`, media JSON, counts, viewer reaction/bookmark/follow flags and linked artwork preview. |
| `get_post_detail(uuid)` | Single-post detail RPC respecting post visibility and profile privacy; used for direct links and private previews. |
| `get_post_comments(uuid)` | Returns comments with author summary for a viewable post (≤ 200 rows). |
| `search_public_profiles(text, integer, integer)` | Searches public profiles by username/display name/bio (limit clamped 1–30). |
| `search_artworks(text, integer, integer)` | Searches viewer-visible artworks by title/description/materials/tags (limit clamped 1–30). |
| `get_profile_follow_info(uuid)` | Returns follower/following counts and viewer-following flag for a public profile or the viewer's own. |
| `toggle_post_reaction(uuid)` | Authenticated toggle of a `like` on a viewable post; returns `(reacted, reaction_count)`. |
| `toggle_post_bookmark(uuid)` | Authenticated toggle of a saved post on a viewable post; returns `bookmarked`. |
| `toggle_follow(uuid)` | Authenticated toggle of following a public profile (no self-follow); returns `(following, follower_count)`. |
| `get_moderation_reports(text, integer)` | Moderator-only list of reports with target preview/author and reporter (limit clamped 1–100). |
| `review_report(uuid, text, text)` | Moderator-only report decision (`dismiss`, `resolve`, `remove_content`); removing a post/comment deletes it, an artwork is made private and a profile is made non-public; records `moderation_actions` and `audit_logs`. |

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

Storage: `avatars` bucket is public-read for signed-in/anon users; authenticated users can insert/update/delete only under `avatars/{auth.uid()}/...`. The `artworks` bucket is private; media paths follow `artworks/{auth.uid()}/{artwork_id}/{random}.webp` and are readable only when `can_access_artwork_media` allows it (owner always; public/unlisted media on public profiles). The `posts` bucket is private; paths follow `posts/{auth.uid()}/{post_id}/{random}.webp` and are readable only when `can_access_post_media` allows it (owner always; public/unlisted posts on public profiles); inserts require the post id to belong to `auth.uid()`. All buckets cap files at 5 MB and restrict MIME types to JPEG/PNG/WebP/AVIF (the app also verifies file signatures and re-encodes to WebP via Sharp).

## Seed data

`seed.sql` inserts Helwan University with Faculties of Fine Arts, Applied Arts and Art Education plus representative departments. It is idempotent (`on conflict do update`). Administrative staff can rename/add data later via SQL or a future admin UI.

## Testing

The Phase 1–3 checklist is now automated in executable form:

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
- Report visibility/duplicates, moderator-only review, content removal and moderation/audit logging.
- Storage folder ownership for `avatars`, `artworks` and `posts`, owned artwork/post requirement, and private object reads denied to anon/other users.
- Account deletion cascades from `auth.users` to profile, artworks, posts and related rows.

Phase 4 introduced no schema migration (security headers, policies, rate limiting and ops scripts only); `apply_all.sql` and `apply_phase3.sql` remain the latest combined SQL files.
