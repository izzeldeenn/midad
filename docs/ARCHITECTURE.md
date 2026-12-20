# Architecture — مِداد MIDĀD

This document describes the architecture actually implemented in the repository. The original proposal and rationale are in [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md).

## 1. Overview

MIDĀD is a **modular monolith**: one Next.js application organised into independent logical modules, backed by Supabase (PostgreSQL + Auth + Storage). It avoids microservices and premature feature modules.

```text
Browser (PWA-ready)
   │  RTL/LTR UI, React Server + Client Components
   ▼
apps/web/proxy.ts
   │  • Nonce-based CSP generation + x-nonce request header
   │  • Locale negotiation & /{locale} redirect
   │  • Supabase session refresh (cookie-based)
   │  • Auth guard for protected segments (safe internal next path)
   ▼
apps/web/app/[locale]/**
   │  Server Components: fetch data through Supabase (RLS enforced)
   │  Client Components: forms via useActionState
   ▼
apps/web/modules/*/actions.ts  (Server Actions)
   │  • Rate limiting (lib/rate-limit.ts)
   │  • Zod validation (packages/shared)
   │  • Auth + ownership checks
   │  • Calls Supabase / RPCs
   ▼
Supabase
   ├── Auth (email/password, confirm, recovery)
   ├── PostgreSQL + RLS + SECURITY DEFINER RPCs
   └── Storage (avatars public bucket, artworks/posts/learning/products/events private buckets, per-user folder policies)
```

## 2. Monorepo layout

| Path | Responsibility |
| --- | --- |
| `apps/web` | The only deployable application. Routes, components, server actions, Supabase clients. |
| `packages/config` | Shared `tsconfig.base.json`. |
| `packages/shared` | Constants (locales, membership types, roles, artwork types), privacy levels, Zod schemas and username normalisation. Consumed by both client and server. |
| `packages/ui` | Presentational primitives independent of business logic: Button, Card, form fields, Alert, Badge, `cn`. |
| `packages/database` | Hand-written row types for the schema and table-name constants. Replaceable later with generated Supabase types. |
| `supabase/` | Ordered SQL migrations, seed data, and database test notes. |

Workspace packages are consumed directly from TypeScript source (`exports` points to `src/index.ts`) and compiled by Next via `transpilePackages`.

## 3. Frontend routes

```text
apps/web/app/
├── manifest.ts                     # PWA manifest
├── robots.ts                       # robots.txt (excludes private routes)
├── sitemap.ts                      # localized sitemap.xml
├── globals.css                     # Tailwind v4 + design tokens + theme
├── auth/callback/route.ts          # Email confirm / OAuth / recovery code exchange
├── api/account/export/route.ts     # JSON export (authenticated)
├── api/health/route.ts             # Monitoring health probe (no secrets)
└── [locale]/                       # Root layout (html/body, dir=rtl|ltr)
    ├── layout.tsx                  # Header/footer, theme script, metadata
    ├── page.tsx                    # Public landing page
    ├── not-found.tsx / error.tsx
    ├── (auth)/
    │   ├── layout.tsx              # Split auth layout with brand panel
    │   ├── login/page.tsx
    │   ├── register/page.tsx
    │   ├── forgot-password/page.tsx
    │   └── reset-password/page.tsx
    ├── onboarding/page.tsx         # Protected: memberships + academic profile
    ├── settings/
    │   ├── layout.tsx              # Protected + settings navigation
    │   ├── profile/page.tsx        # Profile info, avatar/cover, skills & links
    │   ├── artworks/page.tsx       # Manage own artworks
    │   ├── artworks/new/page.tsx
    │   ├── artworks/[id]/edit/page.tsx
    │   ├── memberships/page.tsx
    │   └── account/page.tsx
    ├── u/[username]/page.tsx       # Public profile + filterable portfolio gallery
    ├── artworks/[id]/page.tsx      # Artwork detail (privacy-aware, shareable)
    ├── admin/page.tsx              # Protected: moderation queue (reports + verification) & admin
    ├── feed/page.tsx               # Community feed: tabs, category filter, search, composer CTA, pagination
    ├── feed/new/page.tsx           # Protected: create post (text, images, category, artwork link, privacy)
    ├── feed/[id]/page.tsx          # Post detail with comments & interactions
    ├── feed/[id]/edit/page.tsx     # Protected: edit/delete own post
    ├── bookmarks/page.tsx          # Protected: saved posts
    ├── search/page.tsx             # Unified search: posts, artworks, members
    ├── privacy/page.tsx            # Localized privacy policy
    ├── terms/page.tsx              # Localized terms of use
    ├── copyright/page.tsx          # Localized copyright/content policy
    ├── safety/page.tsx             # Localized safety & abuse-reporting policy
    ├── challenges/                 # Challenges list, detail, create/edit (Phase 5)
    ├── exhibitions/                # Digital exhibitions list, detail, create/edit (Phase 5)
    ├── ambassadors/page.tsx        # Department ambassador directory & management (Phase 5)
    ├── learning/                   # Learning Hub: paths, courses, lessons, saved (Phase 6)
    │   ├── page.tsx                # Browse paths & courses
    │   ├── saved/page.tsx          # Protected: saved lessons
    │   ├── paths/{new,[id],[id]/edit}/page.tsx
    │   ├── courses/{new,[id],[id]/edit}/page.tsx
    │   └── lessons/{new,[id],[id]/edit}/page.tsx
    ├── marketplace/                # Marketplace: browse, detail, create/edit, seller storefront (Phase 6)
    │   ├── page.tsx
    │   ├── new/page.tsx
    │   ├── [id]/page.tsx           # Detail, inquiry, report, media
    │   ├── [id]/edit/page.tsx
    │   └── seller/[username]/page.tsx
    ├── collaboration/              # Collaboration projects: list, detail, create/edit (Phase 6)
    │   └── {page.tsx,new/page.tsx,[id]/page.tsx,[id]/edit/page.tsx}
    ├── events/                     # Community events: list, detail, create/edit (Phase 6)
    │   └── {page.tsx,new/page.tsx,[id]/page.tsx,[id]/edit/page.tsx}
    └── games/                      # Art games hub + playable game pages (Phase 6)
        ├── page.tsx                # Games list, personal bests, leaderboard preview
        └── [gameKey]/page.tsx      # Game player, save score, leaderboard
```

### Module boundaries

| Module | Location | Notes |
| --- | --- | --- |
| Auth | `modules/auth/actions.ts` | login, register, forgot/reset password, sign out |
| Onboarding | `modules/onboarding/actions.ts` | memberships + academic affiliation |
| Settings | `modules/settings/actions.ts` | profile update, avatar/cover upload, memberships, verification request |
| Artworks | `modules/artworks/actions.ts` | artwork create/update/delete, multi-image processing & upload, media cleanup, tags |
| Account | `modules/account/actions.ts` | permanent account deletion via service role + storage cleanup |
| Community | `modules/community/actions.ts` | posts CRUD, post image processing/upload, comments, reaction/bookmark/follow toggles, reports |
| Administration | `modules/admin/actions.ts` | verification review RPC, report moderation RPC |
| Challenges | `modules/challenges/actions.ts` | challenge CRUD/status, submissions, bounded votes |
| Critique | `modules/critique/actions.ts` | critique requests, critiques, helpful marks, deletions |
| Exhibitions | `modules/exhibitions/actions.ts` | exhibition CRUD/status, artwork curation |
| Ambassadors | `modules/ambassadors/actions.ts` | department ambassador appointment and deactivation |
| Learning | `modules/learning/actions.ts` | learning paths/courses/lessons/resources CRUD, lesson bookmark/completion/rating, resource uploads |
| Marketplace | `modules/marketplace/actions.ts` | product CRUD/status, image processing/upload/removal, buyer inquiries |
| Collaboration | `modules/collaboration/actions.ts` | project CRUD with skills, applications, owner/moderator review |
| Events | `modules/events/actions.ts` | event CRUD/status, media upload/removal, registration/cancellation |
| Games | `modules/games/actions.ts` | save validated art-game scores and trigger achievements/leaderboard updates |

Cross-cutting security helpers live in `lib/security.ts` (safe internal redirect validation, CSP builder), `lib/rate-limit.ts` (in-memory fixed-window limiter), `lib/logger.ts` (redacted JSON events), `lib/policies.ts` (policy metadata), and `lib/supabase/proxy.ts` (session refresh + nonce/CSP request header propagation). Policy pages share `components/layout/policy-page.tsx`.

Artwork UI lives in `components/artworks` (`ArtworkForm`, `PortfolioGallery`, `ArtworkViewer`, `DeleteArtworkButton`); image validation, re-encoding and signed URL helpers live in `lib/storage.ts`. Community UI lives in `components/community` (`PostCard`, `PostActions`, `PostForm`, `CommentSection`, `FollowButton`, `ReportForm`, `PaginationNav`, `DeletePostButton`) with server-side read helpers and hydration in `lib/community.ts`. Phase 5 modules live in `components/challenges`, `components/critique`, `components/exhibitions` and `components/ambassadors` with server-side read helpers in `lib/challenges.ts`, `lib/critique.ts`, `lib/exhibitions.ts` and `lib/ambassadors.ts`. Phase 6 modules live in `components/learning`, `components/marketplace`, `components/collaboration`, `components/events` and `components/games` with server-side read helpers in `lib/learning.ts` (+ `lib/learning-auth.ts`), `lib/marketplace.ts`, `lib/collaboration.ts`, `lib/events.ts` and `lib/games.ts`.

## 4. Internationalisation

- Locales: `ar` (default, RTL) and `en` (LTR), defined in `packages/shared/src/constants.ts`.
- Route prefix: every page lives under `/{locale}`.
- `apps/web/proxy.ts` redirects unprefixed paths to `/{locale}` using the `NEXT_LOCALE` cookie, then `Accept-Language`, then default `ar`.
- Dictionaries: `apps/web/messages/ar.json` and `en.json`, loaded server-side via `lib/i18n/get-dictionary.ts`. Client components receive `dict` as serialisable props.
- Validation messages are keys (e.g. `password_too_short`) stored in the `errors` section of both dictionaries; server actions translate them before returning `FormState`.
- Formatting uses `Intl.DateTimeFormat` / `Intl.NumberFormat` with `ar-EG` / `en-US`.
- Tailwind logical properties keep RTL/LTR layout correct without duplicated CSS.
- Route-level loading screens live in `loading.tsx` files across `app/[locale]` and render `components/ui/page-loading.tsx` (`PageLoading` with layout kinds: `home`, `feed`, `list`, `grid`, `media-grid`, `detail`, `form`, `profile`, `search`, `settings`, `admin`, `auth`). Skeletons are built on the `Skeleton` primitive from `packages/ui`. `proxy.ts` forwards `x-locale` as a request header so loading boundaries (which receive no `params`) resolve the localized announcement via `lib/i18n/request-locale.ts`.

## 5. Auth & session flow

1. **Register** — `registerAction` validates input, checks `is_username_available` RPC, calls `supabase.auth.signUp` with metadata (`display_name`, `username`, `membership_type`, `locale`). A database trigger `handle_new_user` creates `profiles`, initial `memberships`, and the `member` role in `user_roles` atomically.
2. **Email confirmation / recovery** — Supabase redirects to `/auth/callback?code=...&next=...`. The route handler exchanges the code (or verifies `token_hash`) and redirects to a safe relative `next` path. The `next` parameter is validated to start with `/` and not `//`.
3. **Login** — `signInWithPassword` sets auth cookies through `@supabase/ssr`; server action redirects to a safe `next` path or locale home. Safe paths are validated with `isSafeInternalPath()` (single leading slash, no `//`, backslashes or control/encoded-control characters), and auth actions are IP rate-limited.
4. **Session refresh** — `apps/web/proxy.ts` generates a per-request CSP nonce, passes `x-nonce`, `x-locale` and `Content-Security-Policy` request headers to `updateSession`, refreshes tokens with `auth.getUser()` and copies updated cookies to any redirect response. The layout reads `x-nonce` for the inline theme script.
5. **Provider** — when Supabase env vars are missing or malformed, `getSupabaseEnv().configured` is `false`; proxy skips auth and pages render setup notices instead of crashing. Builds work without credentials.
6. **Guards** — proxy guards `/onboarding`, `/settings`, `/admin`, `/bookmarks` and redirects unauthenticated users to `/{locale}/login?next=...` using a validated safe path. Pages also re-check the session server-side. Admin additionally checks role assignments; permissions are enforced again in PostgreSQL RLS/RPCs.

### Supabase clients

| File | Runtime | Key | Use |
| --- | --- | --- | --- |
| `lib/supabase/client.ts` | Browser | anon | Client-side Supabase (future uploads/realtime) |
| `lib/supabase/server.ts` | Server Components / Actions / Route Handlers | anon + user cookies | All normal data access; RLS applies as the user |
| `lib/supabase/admin.ts` | Server only (`server-only`) | service role | Account deletion; must never reach the client |

## 6. Data access & privacy

- All normal queries run as the authenticated/anon user; RLS is the primary authorization boundary.
- `profiles` SELECT is limited to the owner and moderators. Public pages call `public.get_public_profile(p_username)` which returns only public fields and nulls academic fields when `show_university = false`.
- Membership rows of public profiles are readable by anon/authenticated via `is_profile_public(user_id)` helper; private profiles are not exposed.
- Users cannot self-grant verified memberships or roles:
  - direct membership insert is limited to `verified_at is null`;
  - membership updates are performed by `set_my_memberships` RPC, which preserves verified rows and only touches unverified ones;
  - `user_roles` writes are admin-only; verification approval is an atomic RPC that also writes an audit log.
- Profile privacy levels: `public` works appear in the public portfolio and can be shared; `unlisted` works are hidden from the portfolio but readable via a direct link; `private` works are visible only to the owner. Public/unlisted media on public profiles is served through short-lived signed URLs from the private `artworks` bucket; direct RLS table queries never expose private/unlisted works to other users.
- Artwork search/category filtering happens client-side over the viewer-visible subset (RLS-filtered); a dedicated search index can replace it when the catalogue grows.
- Image uploads are validated by declared MIME, file signature and size, then auto-oriented, resized and re-encoded to WebP with Sharp (stripping EXIF/XMP/IPTC) before storage.
- Community content: feed/detail/search reads go through SECURITY DEFINER RPCs (`get_feed_posts`, `get_post_detail`, `get_post_comments`, `search_public_profiles`, `search_artworks`). Private posts are visible only to their owner; unlisted posts are hidden from feeds and reachable via direct link (or bookmarks) only when the author profile is public. Post images are served from the private `posts` bucket via short-lived signed URLs. Optional post videos are external YouTube/Vimeo links parsed to allowlisted canonical/embed URLs and shown through a click-to-play privacy-enhanced player; no video files are stored.
- Interactions (reactions, bookmarks, follows) go through `toggle_post_reaction`, `toggle_post_bookmark` and `toggle_follow` RPCs; client components update their local state optimistically/after the server response without a full page reload. Feeds and bookmarks use bounded server-side pagination (`POST_FEED_PAGE_SIZE = 8`, RPC caps at 30 rows per call).
- Reporting writes to `reports` (one open report per reporter/target); moderators review them in `/admin` through `get_moderation_reports` and `review_report`, which records `moderation_actions` and `audit_logs`.
- Phase 6 content follows the same model: learning paths/courses/lessons/resources, products, collaboration projects and events are read through SECURITY DEFINER RPCs so drafts and non-published rows stay hidden. Learning resources, product images and event images live in private `learning`, `products` and `events` buckets (`{user_id}/{entity_id}/{uuid}.{ext}`) served via short-lived signed URLs; uploads are folder-restricted to their owner's path and re-encoded where they are images.
- Learning progress, bookmarks and ratings belong to the learner; product inquiries are visible only to buyer, seller and moderators; project applications only to owner, applicant and moderators; event registrations only to registrants, event owner and moderators. Game scores are written only through `record_game_score` (validated game key, score 0–1000) and the public leaderboard via `get_game_leaderboard` hides private-profile players from others while still showing a player their own row.

## 7. Design system

- Tailwind CSS v4 imported in `globals.css`; `@source` includes `packages/ui/src`.
- Colour tokens are CSS custom properties for light and dark themes (`--background`, `--foreground`, `--primary`, `--accent-soft`, etc.). Components reference them through arbitrary values so the palette can be rebranded in one place.
- Typography: sans stack for UI, display serif stack (`font-display`) for titles; both include Arabic-friendly fallbacks.
- Brand mark: nib/drop motif in `components/brand.tsx`, matching `public/icon.svg` and `icon-maskable.svg`.
- Accessibility: skip link, semantic headings, visible focus rings, `aria-invalid`, `role="alert"`/`status`, `prefers-reduced-motion` handling, logical RTL/LTR spacing.

## 8. Deployment & launch hardening

- Frontend: Vercel or any Node host supporting Next.js 16 (`npm run build` / `npm run start`).
- Database/Auth/Storage: Supabase hosted project; see [`OPERATIONS.md`](./OPERATIONS.md) for backups, monitoring and incident response.
- Environment variables: copy `.env.example` to `apps/web/.env.local` (Next.js loads env files from the app directory); set `NEXT_PUBLIC_SITE_URL` to the production origin and add `/auth/callback` to Supabase Redirect URLs. Both the new publishable/secret key names and legacy anon/service-role names are supported. Optional `SUPABASE_DB_URL` is only for backup/restore scripts.
- Security headers: `next.config.ts` sets `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `X-DNS-Prefetch-Control`, `X-Permitted-Cross-Domain-Policies`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, and production-only HSTS. `proxy.ts` sets a nonce-based CSP (`'strict-dynamic'`, no `'unsafe-eval'` in production, `frame-ancestors 'none'`, Supabase connect/img origins) on localized HTML routes; API/auth callback routes return `NextResponse.next()` and rely on the static headers. The inline theme script uses the request nonce.
- Monitoring: `/api/health` checks env + Supabase REST reachability (200/503, never returns secrets); `lib/logger.ts` emits redacted JSON events. `robots.ts`/`sitemap.ts` serve localized discovery metadata.
- Testing: CI (`.github/workflows/ci.yml`) runs lint, typecheck, build, the executable RLS suite (`scripts/test-rls.sh`) and a production smoke test with degraded health allowed; operators run `scripts/smoke-test.sh <url>` after deployment.

## 9. Known limitations / next steps

- Phase 6 covers learning, marketplace, collaboration, events and art games. Marketplace v1 intentionally has no payments, orders, shipping or escrow; buyers contact sellers by inquiry only. Learning content supports PDF/image resources and external links; event registration checks capacity and start time. Remaining advanced capabilities (payments/orders, richer game content, realtime/offline) are future work.
- Uploaded artwork and post images are re-encoded as WebP (artworks capped at 2560px, posts at 2048px; no separate thumbnail variants yet; browsers size the originals).
- Verification uploads (`proof_url`) are schema-ready but no file upload UI yet; method is manual/student card with reviewer confirmation.
- Email change flow and service worker offline support are not implemented yet.
- Rate limiting is in-memory per instance; use a shared store or edge limiter if horizontally scaled (see `docs/OPERATIONS.md`).
- Admin university/faculty/department CRUD UI is not built; seed data can be edited via SQL until an admin module is added.
- Manual launch gates remain in [`LAUNCH_CHECKLIST.md`](./LAUNCH_CHECKLIST.md) (live staging verification, restore drill, mobile pass, legal review, operator contact channels).
