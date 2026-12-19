# Launch Checklist — مِداد MIDĀD (Phases 1–6)

Launch criteria from [`PRODUCT_SPEC.md`](PRODUCT_SPEC.md#1-شروط-الإطلاق-العام). Code-level items are checked with verification notes; human/operational gates must be completed against the real staging/production environment.

## Product flows

- [x] Registration, email confirmation, login, logout, password recovery implemented (Arabic/English).
- [x] Memberships (student/graduate/artist/educator/organization) and academic affiliation onboarding.
- [x] Public profile with privacy controls (`is_public`, `show_university`) and hidden-field masking via `get_public_profile`.
- [x] Artwork upload with server-side Sharp validation/re-encoding, metadata stripping, 3 visibility levels and signed URLs.
- [x] Artwork gallery/detail pages, community feed, post creation/editing, comments, reactions, bookmarks, follows, unified search.
- [x] Reporting from posts, comments, artworks and profiles; moderation tools in `/admin` with `reports`, `moderation_actions` and `audit_logs`.
- [x] Published policy pages in both locales: Privacy (`/privacy`), Terms (`/terms`), Copyright (`/copyright`), Safety & Reporting (`/safety`), linked in the footer and auth/report flows.
- [x] Clear abuse-reporting path: report dialog on content + safety policy + moderator queue.
- [x] Phase 5 community growth: challenges (create, submissions, bounded voting, recorded results), structured artwork critique requests/critiques, and achievement badges.
- [x] Digital exhibitions (curated by scoped moderators, public artwork gallery, signed media, publish/archive lifecycle) and department ambassador directory/appointment tooling with profile display.
- [x] Phase 6 learning hub: paths, courses, lessons, resources (PDF/image signed URLs), bookmarks, completion, ratings, and educator/moderator authoring.
- [x] Phase 6 marketplace: products with types/prices/media, seller storefront, buyer inquiries, product reporting/archiving, and no payments/orders in v1.
- [x] Phase 6 collaboration: projects with skills/capacity/deadline, applications, owner/moderator review, and membership.
- [x] Phase 6 events: event lifecycle, media, capacity-aware registration/cancellation, and organizer/participant views.
- [x] Phase 6 art games: four playable games, validated score saving, privacy-aware leaderboards, and player/master achievements.
- [x] Account data export JSON and permanent account deletion with storage cleanup (requires server secret key).
- [ ] Public registration flow verified end-to-end on staging/production with a real email inbox and Supabase redirect URL.

## Security, privacy & permissions

- [x] RLS enabled on every `public` table; explicit policies for SELECT/INSERT/UPDATE/DELETE.
- [x] Executable local RLS/permissions suite covering Phases 1–6: `scripts/test-rls.sh` (`supabase/tests/rls_test.sql`), run in CI.
- [x] Nonce-based Content-Security-Policy in `proxy.ts` (no inline script without nonce), plus `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-DNS-Prefetch-Control`, `X-Permitted-Cross-Domain-Policies`.
- [x] Production HSTS (`Strict-Transport-Security`) in `next.config.ts`.
- [x] Hardened same-origin redirect validation (`isSafeInternalPath`) for auth callback, `next` params and protected-route redirects.
- [x] Server-side rate limiting for auth (per IP) and mutations (per user); see [`OPERATIONS.md`](OPERATIONS.md#rate-limiting).
- [x] File upload MIME/signature/size checks + Sharp re-encoding; private `artworks`/`posts`/`learning`/`products`/`events` buckets and per-user folder policies.
- [x] Structured JSON logger with redaction and `/api/health` monitoring endpoint.
- [x] Robots and sitemap include works policies/public routes and exclude private routes.
- [ ] `SUPABASE_SECRET_KEY` configured in deployment environment so account deletion/storage cleanup works; verify removing a test account.
- [ ] Live Supabase RLS/smoke verification on staging (apply migrations `0001`–`0016` or `apply_all.sql`, `seed.sql`; run public registration, artwork/post upload, private signed URLs, challenge submit/vote, exhibition publish, ambassador appointment, learning lesson/rating, product inquiry, project application, event registration, game score/leaderboard, report → moderation, export, delete).
- [ ] Shared rate limiter/CAPTCHA decision if deploying serverless or if signup abuse appears; configure Supabase Auth rate limits.
- [ ] Staging/production Supabase projects and environment variables separated.
- [ ] Review security contact/operator contact channel and publish it in policies/footer.

## Mobile, accessibility & performance

- [x] Logical RTL/LTR Tailwind utilities; both locales tested in pages.
- [x] Image loading optimizations: `decoding="async"` and `loading="lazy"` on non-critical previews/thumbnails; main artwork image eager.
- [ ] Manual device pass: iOS Safari + Android Chrome (real devices or emulators) for `/ar` and `/en`: registration, onboarding, upload, feed, comments, report, moderation.
- [ ] Verify mobile/desktop, light/dark mode, RTL/LTR, keyboard focus and screen-reader labels on changed pages (policies, footer, register, report dialog).
- [ ] Lighthouse/Web Vitals spot check on landing/feed/profile (optional target: no critical issues).

## Operations & policies

- [x] Backup script (`scripts/backup.sh`), restore script (`scripts/restore.sh`) and runbook in [`OPERATIONS.md`](OPERATIONS.md).
- [x] Monitoring health endpoint + structured logging documented.
- [x] Post-deploy smoke test script (`scripts/smoke-test.sh`).
- [ ] Enable Supabase backups/PITR on production; schedule daily database backups off-platform and Storage objects sync.
- [ ] Perform and record a restore drill in staging.
- [ ] Configure external uptime monitor on `/api/health` and log collection/alerting.
- [ ] Legal review of privacy policy, terms of use, copyright/content policy and data-retention wording; update `common.updatedDate`.
- [ ] Finalize open product decisions: student verification method (#2), operator responsibility (#5), final code license AGPL-3.0-or-later (#7).
- [ ] Prepare initial content with the operator account: first announcement, community guidelines explanation, seed universities/categories verified. Do not fabricate users or artworks.
- [ ] Run `scripts/smoke-test.sh` against staging and production after final deploy (requires healthy `/api/health`).

## Final go/no-go

- [ ] All automated checks pass in CI: lint, typecheck, production build, RLS tests.
- [ ] No known critical vulnerabilities; all manual launch gates above checked.
- [ ] Owner sign-off recorded with date and deployed commit SHA.
