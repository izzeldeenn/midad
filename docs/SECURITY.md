# Security & Privacy — مِداد MIDĀD

Security is a launch gate, not a later hardening task. This document records the current security model and the mandatory pre-launch checklist from the foundation specification.

## 1. Principles

- **Least privilege:** the browser only ever receives the Supabase anon key. The service role key is confined to `apps/web/lib/supabase/admin.ts` (imports `server-only`) and used only for account deletion.
- **Server-side authorization:** hiding buttons is never the control. Permissions are enforced in PostgreSQL RLS and RPCs, with server action checks for early user feedback.
- **Ownership verification:** every update/delete query filters by `auth.uid()` or relies on RLS that enforces ownership.
- **Privacy by design:** public profile reads use a dedicated RPC that masks hidden fields; direct table reads of `profiles` are restricted to owner/moderators.
- **No user artwork/data resale:** no AI training or third-party resale of user works without explicit consent. Public policies are required before launch.

## 2. Authentication

- Supabase Auth email/password with optional email confirmation; recovery through email link → `/auth/callback` → `/{locale}/reset-password`.
- The callback validates the `next` redirect to a single leading `/` to prevent open redirects.
- Sessions are refreshed in `apps/web/proxy.ts`; cookies are set via `@supabase/ssr`.
- Protected route segments: `/onboarding`, `/settings`, `/admin`. Every protected page also verifies the user server-side; `/admin` verifies moderator/admin role assignments.
- Logout is via a server action (`signOutAction`) that clears the session and redirects to the locale home.

## 3. Database security invariants

- RLS enabled on every table in `public` (universities, faculties, departments, profiles, memberships, roles, user_roles, verification_requests, audit_logs).
- `SECURITY DEFINER` functions pin `search_path = public, pg_temp`; `PUBLIC` execute is revoked and granted only to `anon`/`authenticated` where needed.
- Users cannot self-assign roles or verified status:
  - `user_roles` writes are admin-only;
  - membership insert requires `verified_at is null`;
  - membership updates happen only through `set_my_memberships` RPC;
  - verification approval is an atomic RPC checking `can_moderate_university` and recording an audit entry.
- Username uniqueness is checked via RPC before signup and enforced by a unique constraint; the trigger resolves rare races with a safe fallback.
- `profiles` direct SELECT is limited to self/moderators; anonymous/public reads use `get_public_profile`.

## 4. File uploads & storage

- `avatars` bucket: 5 MB max, MIME allowlist (JPEG, PNG, WebP, AVIF), public read, authenticated write restricted to folder `{auth.uid()}/...`.
- Artwork uploads (Phase 2) must additionally validate MIME by content, strip sensitive EXIF, generate thumbnails, cap file sizes, and use signed URLs for private content.

## 5. Error handling & data exposure

- Server actions never return raw database/PostgREST errors to users; `getErrorMessage` maps them to translated generic messages.
- Service role key absence produces a localized configuration message rather than leaking secrets.
- Security headers configured in `next.config.ts`: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`. `poweredByHeader` disabled.
- **To add before launch:** Content-Security-Policy, HSTS at the hosting layer, rate limiting, CAPTCHA/Turnstile for signup if abuse appears.

## 6. Privacy controls

- Users can set `is_public = false` to hide their profile from public pages/APIs (owners still see a private preview).
- Users can set `show_university = false`; `get_public_profile` returns null academic fields and the UI shows a hidden notice.
- Account data export: `GET /api/account/export` returns JSON for the authenticated user (profile, memberships, roles, verification requests), `Cache-Control: no-store`.
- Account deletion: requires typing `DELETE`, uses the server-side service role to remove the auth user; FK cascades remove profile, memberships, roles assignments and verification requests. Storage cleanup is a documented follow-up.
- Analytics: none beyond Supabase/database operations. No trackers, no ad networks, no data sale.

## 7. Launch checklist (from the foundation spec)

- [ ] RLS enabled on all user-facing tables and policies reviewed (SELECT/INSERT/UPDATE/DELETE).
- [x] Service role key never in browser code.
- [x] Ownership checked for every mutation (RLS + actions).
- [ ] Rate limiting for signup, comments and voting (Supabase Auth limits + edge/application layer).
- [x] File upload protections for the avatars bucket; extend for artworks in Phase 2.
- [ ] Spam protection and reporting workflow (community phase).
- [x] Administrative actions recorded in `audit_logs` (verification review now; extend to all admin mutations).
- [ ] Backups and restore drill.
- [ ] Staging/production environment separation.
- [ ] Privacy policy, terms of use and copyright policy pages published (Phase 4).
- [ ] Email verification method for students finalized (open decision #2).
- [ ] Legal review of final code license (open decision #7) and operator responsibility (open decision #5).

## 8. Reporting a vulnerability

Until a dedicated security contact is published, report vulnerabilities privately to the project maintainers rather than opening a public issue. Do not include real user data in reports.
