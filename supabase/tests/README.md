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
