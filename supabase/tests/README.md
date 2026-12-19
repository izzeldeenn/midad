# Database tests

Tests for Row Level Security and database functions will live here.

Recommended approach:

- Use `supabase start` + `supabase db reset` to apply migrations and `seed.sql`.
- Add pgTAP tests for policies (e.g. `supabase test db`).
- Minimum Phase 1 coverage before launch:
  - A user can read and update only their own profile.
  - Anon cannot read private profiles or hidden academic fields.
  - A user cannot grant themselves roles or verified memberships.
  - Only moderators can review verification requests within their scope.
  - `get_public_profile` masks academic fields when `show_university = false`.

- Phase 2 artwork coverage:
  - A user can create artworks only for themselves and cannot read/update/delete another user's artwork.
  - Private and unlisted artworks are hidden from direct table reads and public profile galleries.
  - `get_artwork_detail` returns private works only to the owner; unlisted works require a public profile.
  - Media rows and storage objects are only writable under the owner's own folder and artwork id.
  - Public/unlisted media on public profiles can be signed by anon; private media cannot.

- Phase 3 community coverage:
  - Posts are writable only by their author; linking another user's artwork is rejected by the ownership trigger.
  - Private posts are visible only to the owner; unlisted posts are hidden from `get_feed_posts` but readable via `get_post_detail`/direct link on public profiles; private-profile posts are hidden from visitors and anon.
  - `get_feed_posts` pagination is bounded (limit clamped to 1–30), category filter works, and `following_only`/`bookmarked_only` only return the viewer's own relations.
  - `toggle_post_reaction`, `toggle_post_bookmark` and `toggle_follow` require authentication, reject private/inaccessible targets, and prevent self-follow; duplicate reaction rows are prevented.
  - Comments are readable only on viewable posts and deletable only by their author.
  - Reports are insertable as self only, readable only by reporter/moderators, and duplicate open reports per reporter/target are rejected.
  - Only moderators/admins can call `get_moderation_reports` and `review_report`; `remove_content` removes the target (or hides artwork/profile), marks related open reports resolved, and writes `moderation_actions` + `audit_logs`.
  - `posts` storage objects follow `{user_id}/{post_id}/{file}`: owner can write only under their folder and owned post; reads are allowed via `can_access_post_media` for public/unlisted posts on public profiles and denied for private posts/others.
  - Account deletion cascades to posts, comments, reactions, bookmarks and follows.
