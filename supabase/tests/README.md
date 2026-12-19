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
