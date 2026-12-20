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

- RLS enabled on every table in `public` (universities, faculties, departments, profiles, memberships, roles, user_roles, verification_requests, audit_logs, artwork_categories, artworks, artwork_media, tags, artwork_tags, posts, post_media, comments, reactions, bookmarks, follows, reports, moderation_actions, challenges, challenge_submissions, challenge_votes, achievements, user_achievements, critique_requests, artwork_critiques, exhibitions, exhibition_artworks, department_ambassadors, learning_paths, courses, lessons, resources, learning_progress, lesson_bookmarks, lesson_ratings, products, product_media, product_inquiries, projects, project_skills, project_applications, project_members, events, event_media, event_registrations, game_scores).
- `SECURITY DEFINER` functions pin `search_path = public, pg_temp`; `PUBLIC` execute is revoked and granted only to `anon`/`authenticated` where needed.
- Users cannot self-assign roles or verified status:
  - `user_roles` writes are admin-only;
  - membership insert requires `verified_at is null`;
  - membership updates happen only through `set_my_memberships` RPC;
  - verification approval is an atomic RPC checking `can_moderate_university` and recording an audit entry.
- Username uniqueness is checked via RPC before signup and enforced by a unique constraint; the trigger resolves rare races with a safe fallback.
- `profiles` direct SELECT is limited to self/moderators; anonymous/public reads use `get_public_profile`.
- Community content is accessed through `SECURITY DEFINER` RPCs with pinned `search_path`: `get_feed_posts`, `get_post_detail`, `get_post_comments`, `search_public_profiles` and `search_artworks`. Private posts are owner-only; unlisted posts are hidden from feeds and only reachable by direct link/bookmark on a public profile. External post video links (YouTube/Vimeo) are normalized server-side to canonical URLs and rendered only as fixed provider embeds after a click; CSP `frame-src` allows only `www.youtube-nocookie.com` and `player.vimeo.com`.
- Interaction toggles (`toggle_post_reaction`, `toggle_post_bookmark`, `toggle_follow`) require `auth.uid()`, re-check target visibility, and prevent self-follow. Comments/reactions/bookmarks are scoped to the authenticated user by RLS.
- Phase 5 growth features read through `SECURITY DEFINER` RPCs with pinned `search_path`: `get_challenges`, `get_challenge_detail`, `get_challenge_submissions`, `get_critique_request`, `get_artwork_critiques`, `get_user_achievements`, `get_exhibitions`, `get_exhibition_detail`, `get_exhibition_artworks`, `get_department_ambassadors` and `get_profile_ambassadors`. Draft challenges/exhibitions are manager-only; submission/voting/critique RPCs enforce ownership, windows, vote limits, no self-votes, one open request per artwork and duplicate awards. Exhibition curation is limited to public artworks on public profiles and scoped managers (`can_manage_exhibition`); publishing requires at least one public artwork and writes `audit_logs`. Department ambassador appointments are scoped via `can_moderate_department`; removal soft-deactivates instead of deleting, both write `audit_logs`, and inactive/private-profile appointments are hidden from public RPC and direct reads.
- Phase 6 modules read through `SECURITY DEFINER` RPCs with pinned `search_path`: learning (`get_learning_paths`, `get_learning_path_detail`, `get_courses`, `get_course_detail`, `get_course_lessons`, `get_lesson_detail`, `get_lesson_resources`, `get_my_learning_bookmarks`), marketplace (`get_products`, `get_product_detail`, `get_seller_products`, `get_product_inquiries`), collaboration (`get_projects`, `get_project_detail`, `get_project_skills`, `get_project_members`, `get_project_applications`), events & games (`get_events`, `get_event_detail`, `get_event_registrations`, `get_game_leaderboard`). Drafts/archived products are manager-only, learning progress/bookmarks/ratings are private to the learner, buyer inquiries are limited to buyer/seller/moderators, pending project applications to owner/applicant/moderators, and game scores to their owner. Writes go through `apply_to_project`, `review_project_application`, `register_for_event`, `cancel_event_registration` and `record_game_score` (score range 0–1000 and fixed game keys enforced in the RPC and table constraint). `get_user_achievements` extends to Phase 6 awards (`learning_contributor`, `active_member`, `event_organizer`, `game_player`, `game_master`).
- Reports are readable only by their reporter and moderators. Only moderators can call `get_moderation_reports` / `review_report`; every moderation decision is recorded in `moderation_actions` and `audit_logs`; `review_report` archives reported products in addition to existing content actions.

## 4. File uploads & storage

- Accepted formats: JPEG, PNG, WebP and AVIF with a 5 MB limit (enforced in the app and on the storage buckets; `learning` resources allow PDF plus those image types with a 10 MB limit).
- **Content validation:** every upload is checked against its declared MIME type, size and magic-byte signature before decoding with Sharp.
- **Re-encoding & metadata stripping:** Sharp auto-orients, downsizes (artwork ≤ 2560px, avatar ≤ 1024px, cover ≤ 2400px) and re-encodes every image to WebP, discarding EXIF/XMP/IPTC metadata and invalid polyglot payloads. Learning PDFs are accepted as documents without image re-encoding.
- `avatars` bucket: public read, authenticated write restricted to folder `{auth.uid()}/...`.
- `artworks` bucket: private. Path layout `{auth.uid()}/{artwork_id}/{random}.webp`. Storage `SELECT` is allowed only through the `can_access_artwork_media` helper: owner always, or `public`/`unlisted` works on public profiles; `INSERT` additionally requires the path's artwork id to belong to `auth.uid()`. Media is delivered to pages using short-lived signed URLs (1 hour).
- `posts` bucket: private. Path layout `{auth.uid()}/{post_id}/{random}.webp`. Storage `SELECT` is allowed only through the `can_access_post_media` helper: owner always, or `public`/`unlisted` posts on public profiles; `INSERT` requires the path's post id to belong to `auth.uid()`. Post images are re-encoded (max 2048px) and delivered via short-lived signed URLs (1 hour).
- `learning` bucket: private. Path layout `learning/{auth.uid()}/{lesson_id}/{random}.{ext}`. Reads require `can_access_learning_media` (owner or visible published lesson); inserts/updates/deletes require authoring rights and lesson management (`can_manage_learning_media`). Resources are served via short-lived signed URLs.
- `products` bucket: private. Path layout `products/{auth.uid()}/{product_id}/{random}.webp`; reads require a viewable product (`can_access_product_media`), writes require the seller to own the product (`can_manage_product_media`). Images are served via signed URLs.
- `events` bucket: private. Path layout `events/{auth.uid()}/{event_id}/{random}.webp`; reads require a viewable event (`can_access_event_media`), writes require the event owner (`can_manage_event_media`). Images are served via signed URLs.
- `artwork_media`/`artwork_tags` and `post_media`/`comments` RLS mirrors content visibility (only viewable content is readable by visitors; owners see all their rows).
- Deletion of artworks/posts removes DB rows and attempts storage cleanup; account deletion cleans avatars, artworks, posts, learning, products and events storage folders before removing the auth user.

## 5. Error handling & data exposure

- Server actions never return raw database/PostgREST errors to users; `getErrorMessage` maps them to translated generic messages.
- Service role key absence produces a localized configuration message rather than leaking secrets.
- Security headers: `next.config.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `X-DNS-Prefetch-Control: off`, `X-Permitted-Cross-Domain-Policies: none`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy` (camera/microphone/geolocation/payment/usb disabled), and production-only HSTS (`max-age=63072000; includeSubDomains; preload`). `poweredByHeader` disabled.
- Content-Security-Policy: generated per request in `proxy.ts` with a nonce (`lib/security.ts`): `default-src 'self'`, `script-src 'self' 'nonce-…' 'strict-dynamic'` (plus `'unsafe-eval'` only in development), `style-src 'self' 'unsafe-inline'`, Supabase connect/img origins and websocket origin, plus `https://images.metmuseum.org` for public-domain (CC0) oil paintings on the developers page, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `frame-src https://www.youtube-nocookie.com https://player.vimeo.com` (embedded external post videos only), `worker-src 'self' blob:`, `manifest-src 'self'`, and `upgrade-insecure-requests` in production. The nonce is passed via request headers (`x-nonce`, `Content-Security-Policy`) so Next.js applies it to framework scripts; the inline theme script in `app/[locale]/layout.tsx` uses it. API/auth callback routes skip the CSP middleware and rely on static security headers.
- Application rate limiting: fixed-window in-memory limiter (`lib/rate-limit.ts`) on auth (per IP) and community/admin/settings/onboarding/artworks/account mutations (per user); limits documented in [`OPERATIONS.md`](./OPERATIONS.md#rate-limiting). **Caveat:** per-instance memory; add a shared store/edge limiter or Supabase Auth rate-limit settings when deploying serverless/multi-instance.
- Monitoring & logging: `/api/health` (200/503, no-store, no secrets) and `lib/logger.ts` structured JSON logs with sensitive-key redaction.
- **Still recommended before/after launch:** CAPTCHA/Turnstile for signup if abuse appears; verify Supabase Auth built-in rate limits; edge WAF; shared rate-limit store for horizontal scaling.

## 6. Privacy controls

- Users can set `is_public = false` to hide their profile from public pages/APIs (owners still see a private preview); artwork galleries and `get_artwork_detail` also require a public profile for non-owners.
- Users can set `show_university = false`; `get_public_profile` returns null academic fields and the UI shows a hidden notice.
- Per-artwork privacy: `public` (portfolio + shareable), `unlisted` (hidden from portfolio, direct link only) and `private` (owner only). `get_artwork_detail` and the storage helper enforce these rules server-side.
- External post video links: posts may include an optional YouTube or Vimeo URL; video files are not uploaded to Supabase Storage. URLs are normalized server-side against an allowlisted host/ID parser (`packages/shared/src/video.ts`), stored as canonical links, and only emitted as privacy-enhanced player iframes (`youtube-nocookie.com` / `player.vimeo.com`) after an explicit click; CSP `frame-src` allows only those two player origins. External links open with `noopener noreferrer`.
- Per-post privacy: `public` (appears in feed/search), `unlisted` (hidden from feeds/search but reachable via direct link or bookmarks on a public profile) and `private` (owner only). Feeds, detail and storage helpers enforce these rules server-side.
- Reporting & moderation: any authenticated user can report posts, comments, artworks, profiles, challenges, challenge entries, critiques or products (duplicate open reports per target are rejected). Reports are visible to the reporter and moderators; moderators dismiss, resolve or remove content from `/admin`, recording `moderation_actions` and `audit_logs`. Removing a reported product sets it to `archived`.
- Account data export: `GET /api/account/export` returns JSON for the authenticated user (profile, memberships, roles, verification requests, artworks with media and tags, posts, comments, reactions, bookmarks, following, challenge submissions/votes, critique requests/critiques, achievements, curated exhibitions and department ambassador appointments, learning paths/courses/lessons/resources with progress, bookmarks and ratings, products with media and inquiries, projects with skills, applications and members, events with registrations and media, and game scores), `Cache-Control: no-store`.
- Account deletion: requires typing `DELETE`, cleans the user's avatar/artwork/post/learning/product/event storage folders and uses the server-side service role to remove the auth user; FK cascades remove profile, memberships, role assignments, verification requests, artworks/media/tags, posts/post media, comments, reactions, bookmarks, follows, challenge submissions/votes, critiques, achievements, curated exhibitions/artwork links, department ambassador appointments, learning content/progress/bookmarks/ratings, products/media/inquiries, projects/skills/applications/members, events/media/registrations and game scores.
- Analytics: none beyond Supabase/database operations. No trackers, no ad networks, no data sale.

## 7. Launch checklist (from the foundation spec)

Code-level items are complete; operational/legal gates remain tracked in [`LAUNCH_CHECKLIST.md`](./LAUNCH_CHECKLIST.md).

- [x] RLS enabled on all user-facing tables and policies reviewed (SELECT/INSERT/UPDATE/DELETE); executable suite in `supabase/tests/rls_test.sql` run by `scripts/test-rls.sh` and CI.
- [x] Service role key never in browser code.
- [x] Ownership checked for every mutation (RLS + actions).
- [x] Rate limiting for auth, signup, posts, comments, reactions, reports and settings (application layer; Supabase Auth limits/edge WAF recommended for scaling).
- [x] File upload protections and private signed-URL storage for the avatars, artworks, posts, learning, products and events buckets (MIME/signature/size validation, Sharp re-encoding with EXIF stripping).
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
