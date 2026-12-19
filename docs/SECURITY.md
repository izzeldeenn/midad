# Security & Privacy — مِداد MIDĀD

Security is a launch gate, not a later hardening task. This document records the current security model and the mandatory pre-launch checklist from the foundation specification.

## 1. Principles

- **Least privilege:** the browser only ever receives the Supabase anon key. The service role key is confined to `apps/web/lib/supabase/admin.ts` (imports `server-only`) and used only for account deletion.
- **Server-side authorization:** hiding buttons is never the control. Permissions are enforced in PostgreSQL RLS and RPCs, with server action checks for early user feedback.
- **Ownership verification:** every update/delete query filters by `auth.uid()` or relies on RLS that enforces ownership.
- **Privacy by design:** public profile reads use a dedicated RPC that masks hidden fields; direct table reads of `profiles` are restricted to owner/moderators.
- **No user artwork/data resale:** no AI training or third-party resale of user works without explicit consent. Public privacy, terms, copyright and safety policies are published in both locales.

## 2. Authentication

- Supabase Auth email/password with optional email confirmation; recovery through email link → `/auth/callback` → `/{locale}/reset-password`.
- The callback, login action and protected-route redirect validate `next` with `isSafeInternalPath()` (`lib/security.ts`): single leading `/`, no protocol-relative `//`, backslashes, control characters, or percent-encoded control/backslash sequences.
- Auth server actions are rate-limited per IP (login 15/min; register 5/10min; forgot 5/15min; reset 10/15min).
- Sessions are refreshed in `apps/web/proxy.ts`; cookies are set via `@supabase/ssr`.
- Protected route segments: `/onboarding`, `/settings`, `/admin`, `/bookmarks`. Every protected page also verifies the user server-side; `/admin` verifies moderator/admin role assignments.
- Logout is via a server action (`signOutAction`) that clears the session and redirects to the locale home.

## 3. Database security invariants

- RLS enabled on every table in `public` (universities, faculties, departments, profiles, memberships, roles, user_roles, verification_requests, audit_logs, artwork_categories, artworks, artwork_media, tags, artwork_tags, posts, post_media, comments, reactions, bookmarks, follows, reports, moderation_actions).
- `SECURITY DEFINER` functions pin `search_path = public, pg_temp`; `PUBLIC` execute is revoked and granted only to `anon`/`authenticated` where needed.
- Users cannot self-assign roles or verified status:
  - `user_roles` writes are admin-only;
  - membership insert requires `verified_at is null`;
  - membership updates happen only through `set_my_memberships` RPC;
  - verification approval is an atomic RPC checking `can_moderate_university` and recording an audit entry.
- Username uniqueness is checked via RPC before signup and enforced by a unique constraint; the trigger resolves rare races with a safe fallback.
- `profiles` direct SELECT is limited to self/moderators; anonymous/public reads use `get_public_profile`.
- Community content is accessed through `SECURITY DEFINER` RPCs with pinned `search_path`: `get_feed_posts`, `get_post_detail`, `get_post_comments`, `search_public_profiles` and `search_artworks`. Private posts are owner-only; unlisted posts are hidden from feeds and only reachable by direct link/bookmark on a public profile.
- Interaction toggles (`toggle_post_reaction`, `toggle_post_bookmark`, `toggle_follow`) require `auth.uid()`, re-check target visibility, and prevent self-follow. Comments/reactions/bookmarks are scoped to the authenticated user by RLS.
- Reports are readable only by their reporter and moderators. Only moderators can call `get_moderation_reports` / `review_report`; every moderation decision is recorded in `moderation_actions` and `audit_logs`.

## 4. File uploads & storage

- Accepted formats: JPEG, PNG, WebP and AVIF with a 5 MB limit (enforced in the app and on the storage buckets).
- **Content validation:** every upload is checked against its declared MIME type, size and magic-byte signature before decoding with Sharp.
- **Re-encoding & metadata stripping:** Sharp auto-orients, downsizes (artwork ≤ 2560px, avatar ≤ 1024px, cover ≤ 2400px) and re-encodes every image to WebP, discarding EXIF/XMP/IPTC metadata and invalid polyglot payloads.
- `avatars` bucket: public read, authenticated write restricted to folder `{auth.uid()}/...`.
- `artworks` bucket: private. Path layout `{auth.uid()}/{artwork_id}/{random}.webp`. Storage `SELECT` is allowed only through the `can_access_artwork_media` helper: owner always, or `public`/`unlisted` works on public profiles; `INSERT` additionally requires the path's artwork id to belong to `auth.uid()`. Media is delivered to pages using short-lived signed URLs (1 hour).
- `posts` bucket: private. Path layout `{auth.uid()}/{post_id}/{random}.webp`. Storage `SELECT` is allowed only through the `can_access_post_media` helper: owner always, or `public`/`unlisted` posts on public profiles; `INSERT` requires the path's post id to belong to `auth.uid()`. Post images are re-encoded (max 2048px) and delivered via short-lived signed URLs (1 hour).
- `artwork_media`/`artwork_tags` and `post_media`/`comments` RLS mirrors content visibility (only viewable content is readable by visitors; owners see all their rows).
- Deletion of artworks/posts removes DB rows and attempts storage cleanup; account deletion cleans avatars, artworks and posts storage folders before removing the auth user.

## 5. Error handling & data exposure

- Server actions never return raw database/PostgREST errors to users; `getErrorMessage` maps them to translated generic messages.
- Service role key absence produces a localized configuration message rather than leaking secrets.
- Security headers: `next.config.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `X-DNS-Prefetch-Control: off`, `X-Permitted-Cross-Domain-Policies: none`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy` (camera/microphone/geolocation/payment/usb disabled), and production-only HSTS (`max-age=63072000; includeSubDomains; preload`). `poweredByHeader` disabled.
- Content-Security-Policy: generated per request in `proxy.ts` with a nonce (`lib/security.ts`): `default-src 'self'`, `script-src 'self' 'nonce-…' 'strict-dynamic'` (plus `'unsafe-eval'` only in development), `style-src 'self' 'unsafe-inline'`, Supabase connect/img origins and websocket origin, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `frame-src 'none'`, `worker-src 'self' blob:`, `manifest-src 'self'`, and `upgrade-insecure-requests` in production. The nonce is passed via request headers (`x-nonce`, `Content-Security-Policy`) so Next.js applies it to framework scripts; the inline theme script in `app/[locale]/layout.tsx` uses it. API/auth callback routes skip the CSP middleware and rely on static security headers.
- Application rate limiting: fixed-window in-memory limiter (`lib/rate-limit.ts`) on auth (per IP) and community/admin/settings/onboarding/artworks/account mutations (per user); limits documented in [`OPERATIONS.md`](./OPERATIONS.md#rate-limiting). **Caveat:** per-instance memory; add a shared store/edge limiter or Supabase Auth rate-limit settings when deploying serverless/multi-instance.
- Monitoring & logging: `/api/health` (200/503, no-store, no secrets) and `lib/logger.ts` structured JSON logs with sensitive-key redaction.
- **Still recommended before/after launch:** CAPTCHA/Turnstile for signup if abuse appears; verify Supabase Auth built-in rate limits; edge WAF; shared rate-limit store for horizontal scaling.

## 6. Privacy controls

- Users can set `is_public = false` to hide their profile from public pages/APIs (owners still see a private preview); artwork galleries and `get_artwork_detail` also require a public profile for non-owners.
- Users can set `show_university = false`; `get_public_profile` returns null academic fields and the UI shows a hidden notice.
- Per-artwork privacy: `public` (portfolio + shareable), `unlisted` (hidden from portfolio, direct link only) and `private` (owner only). `get_artwork_detail` and the storage helper enforce these rules server-side.
- Per-post privacy: `public` (appears in feed/search), `unlisted` (hidden from feeds/search but reachable via direct link or bookmarks on a public profile) and `private` (owner only). Feeds, detail and storage helpers enforce these rules server-side.
- Reporting & moderation: any authenticated user can report posts, comments, artworks or profiles (duplicate open reports per target are rejected). Reports are visible to the reporter and moderators; moderators dismiss, resolve or remove content from `/admin`, recording `moderation_actions` and `audit_logs`.
- Account data export: `GET /api/account/export` returns JSON for the authenticated user (profile, memberships, roles, verification requests, artworks with media and tags, posts, comments, reactions, bookmarks, following), `Cache-Control: no-store`.
- Account deletion: requires typing `DELETE`, cleans the user's avatar/artwork/post storage folders and uses the server-side service role to remove the auth user; FK cascades remove profile, memberships, roles assignments, verification requests, artworks/media/tags, posts/post media, comments, reactions, bookmarks and follows.
- Analytics: none beyond Supabase/database operations. No trackers, no ad networks, no data sale.

## 7. Launch checklist (from the foundation spec)

Code-level items are complete; operational/legal gates remain tracked in [`LAUNCH_CHECKLIST.md`](./LAUNCH_CHECKLIST.md).

- [x] RLS enabled on all user-facing tables and policies reviewed (SELECT/INSERT/UPDATE/DELETE); executable suite in `supabase/tests/rls_test.sql` run by `scripts/test-rls.sh` and CI.
- [x] Service role key never in browser code.
- [x] Ownership checked for every mutation (RLS + actions).
- [x] Rate limiting for auth, signup, posts, comments, reactions, reports and settings (application layer; Supabase Auth limits/edge WAF recommended for scaling).
- [x] File upload protections and private signed-URL storage for the avatars, artworks and posts buckets (MIME/signature/size validation, Sharp re-encoding with EXIF stripping).
- [x] Content reporting workflow and moderator review tools with moderation/audit logs.
- [x] Administrative actions recorded in `audit_logs` (verification review and report moderation).
- [x] Privacy policy, terms of use, copyright/content policy and safety/abuse-reporting policy pages published in Arabic and English (`/ar|en/{privacy,terms,copyright,safety}`), linked in footer/auth/report flows.
- [x] Security headers, nonce CSP and production HSTS; hardened internal redirect validation.
- [x] Health endpoint, structured logs, backup/restore scripts and operations runbook (`docs/OPERATIONS.md`).
- [ ] Backups enabled (Supabase PITR/backups + scheduled `scripts/backup.sh` + Storage object sync) and restore drill completed in staging.
- [ ] Staging/production environment separation.
- [ ] Live staging verification: apply migrations, public registration with real email, private signed URLs, moderation, export/delete, smoke test.
- [ ] Mobile device/accessibility pass.
- [ ] Operator/official contact channels published in policies/footer; review policies with legal counsel.
- [ ] Email verification method for students finalized (open decision #2).
- [ ] Legal review of final code license (open decision #7) and operator responsibility (open decision #5).

## 8. Reporting a vulnerability

Until a dedicated security contact is published, report vulnerabilities privately to the project maintainers rather than opening a public issue. Do not include real user data in reports.
