# AGENTS.md — مِداد MIDĀD

Guidelines for AI coding agents and contributors working in this repository.

## Project context

- **مِداد / MIDĀD** is an independent, open-source digital community for art students, graduates and artists.
- The canonical product, UX, architecture and roadmap specification is [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md). Read it before making product decisions.
- Current implementation covers Phase 0 (foundation) + Phase 1 (Core Foundation) + Phase 2 (Profiles & Portfolio) + Phase 3 (Community: feed, posts, comments, reactions, bookmarks, follows, search, reports, moderation tools) + Phase 4 (Launch Preparation: policies, CSP/security headers, rate limiting, health/logging, RLS tests, backup/restore/smoke scripts, docs) + Phase 5 (Community Growth: challenges with submissions, bounded voting and recorded results, structured artwork critique, achievements, curated digital exhibitions and department ambassadors) + Phase 6 Expansion (Learning Hub with paths/courses/lessons/resources/bookmarks/progress/ratings, Marketplace products/media/inquiries without payments or orders, Collaboration projects/skills/applications/members, Events with media/registrations, and four Art Games with scores/leaderboards/achievements). Remaining launch gates are manual and tracked in `docs/LAUNCH_CHECKLIST.md`.
- Default locale is Arabic (`ar`, RTL). English (`en`, LTR) is a first-class supported locale.

## Stack & commands

- Monorepo via npm workspaces: `apps/web` (Next.js 16 App Router, React 19, Tailwind v4, TypeScript strict), `packages/{config,shared,ui,database}`, `supabase/`.
- Node 22. Install: `npm install`.
- Dev: `npm run dev`. Build: `npm run build`. Lint: `npm run lint`. Types: `npm run typecheck`. Combined: `npm run check`. RLS tests: `bash scripts/test-rls.sh`. Post-deploy smoke: `bash scripts/smoke-test.sh <url>` (use `SMOKE_ALLOW_DEGRADED=1` locally without Supabase).
- Always run `npm run check`, `npm run build`, and `bash scripts/test-rls.sh` (when touching SQL/policies) before claiming work is done. Initialize fresh databases with `supabase/apply_all.sql`; for existing Phase 5 databases apply `supabase/apply_phase6.sql` (migrations `0010`–`0016`).
- No Supabase credentials are required for build; code must degrade gracefully when env vars are missing.

## Next.js 16 rules

- **Read the bundled Next.js docs first** at `apps/web/node_modules/next/dist/docs/` (or `node_modules/next/dist/docs/`) before relying on memory. Next 16 has breaking changes.
- The middleware file convention is replaced by `proxy.ts` at `apps/web/proxy.ts` (export `proxy` + `config.matcher`). Do not create `middleware.ts`.
- `params`, `searchParams`, `cookies()`, and `headers()` are async (`await` them).
- A root layout exists at `apps/web/app/[locale]/layout.tsx` with dynamic segment root param. Do not add `apps/web/app/layout.tsx`.
- Use the App Router only (`apps/web/app`). Server Actions live in `apps/web/modules/*/actions.ts` with `"use server"`; only export async functions from those files.
- Keep the `apps/web/AGENTS.md` Next.js-managed block untouched; Next re-adds it automatically.

## Conventions

- **i18n:** Never hardcode user-facing copy in components. Add keys to both `apps/web/messages/ar.json` and `apps/web/messages/en.json` in the same structure. Use `getDictionary(locale)` in Server Components and pass `dict` to Client Components. Format dates/numbers with `Intl` via `lib/i18n/config.ts`.
- **Direction:** Use logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`) and `rtl:`/`ltr:` variants only where necessary. Test both locales.
- **Design tokens:** Prefer CSS variables in `apps/web/app/globals.css` (e.g. `bg-[var(--card)]`, `text-[var(--muted-foreground)]`). Support light and dark themes.
- **UI primitives:** Put reusable primitives in `packages/ui`; app-specific components in `apps/web/components`. Use `cn` from `@midad/ui`.
- **Validation:** Shared Zod schemas live in `packages/shared/src/validation.ts`. Schema error messages are dictionary error keys (e.g. `username_format`), mapped by server actions with `dictionaryError` / `parseWithSchema`.
- **Server Actions:** Return translated `FormState` (`{ status, message }`) for form errors/success; use `redirect` for navigation flows. Never expose raw database/Supabase errors to users — use `getErrorMessage(dict, error)`.
- **Types:** No `any` unless unavoidable and justified. Supabase query results are cast to explicit row types from `@midad/database`.

## Security & database invariants

- Every table in `public` must have RLS enabled and explicit policies. Never disable RLS.
- Secret/service role key is server-only (`lib/supabase/admin.ts` imports `server-only`). Never reference `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in client code or `NEXT_PUBLIC_*`.
- Public profile reads must go through `get_public_profile()` RPC so hidden fields (`show_university`, private profiles) cannot leak through direct table queries. `profiles` table SELECT is restricted to the owner and moderators.
- Privileged membership changes go through RPCs (`set_my_memberships`, `review_verification_request`), not direct table updates.
- Community reads use `get_feed_posts`, `get_post_detail`, `get_post_comments`, `search_public_profiles` and `search_artworks` so private/unlisted content and private profiles never leak through direct table queries. Post images live in the private `posts` bucket (`{user_id}/{post_id}/{uuid}.webp`) and are served via signed URLs.
- Phase 5 reads use `get_challenges`, `get_challenge_detail`, `get_challenge_submissions`, `get_exhibitions`, `get_exhibition_detail`, `get_exhibition_artworks`, `get_department_ambassadors`, `get_profile_ambassadors` and `get_user_achievements` so drafts, non-public artworks, inactive ambassadors and private profiles do not leak. Exhibition managers are checked with `can_manage_exhibition()`, department scope with `can_moderate_department()`, and ambassador removal soft-deactivates the row (`is_active = false`).
- Phase 6 reads use `get_learning_paths`, `get_learning_path_detail`, `get_courses`, `get_course_detail`, `get_course_lessons`, `get_lesson_detail`, `get_lesson_resources`, `get_my_learning_bookmarks`, `get_products`, `get_product_detail`, `get_seller_products`, `get_product_inquiries`, `get_projects`, `get_project_detail`, `get_project_skills`, `get_project_members`, `get_project_applications`, `get_events`, `get_event_detail`, `get_event_registrations`, `get_game_leaderboard` and the extended `get_user_achievements` so drafts, archived products, private learning progress/bookmarks/ratings, pending project applications, private profiles and private game scores do not leak. Registration/application writes go through `apply_to_project`, `review_project_application`, `register_for_event`, `cancel_event_registration` and `record_game_score` (scores rejected outside 0–1000 and per key). Product reports flow through `review_report`, which archives reported products. Private storage buckets `learning`, `products` and `events` use `{user_id}/{entity_id}/{uuid}.{ext}` paths and `can_access_*_media`/`can_manage_*_media` helpers.
- Moderation goes through `is_moderator()` policies and the `review_report` RPC; reports are only visible to their reporter and moderators.
- Security baseline: nonce-based CSP is generated in `apps/web/proxy.ts` (`lib/security.ts`) and the nonce is passed through request headers; any inline script must receive the nonce. Redirects must use `isSafeInternalPath()`. Server Actions must call the rate-limit helpers in `apps/web/lib/rate-limit.ts`. Policy pages read from `messages/{ar,en}.json` via `lib/policies.ts`; keep both dictionaries structurally identical. Server logs use `lib/logger.ts` (never log secrets/raw request bodies).
- Use helper functions `is_admin()`, `is_moderator()`, `can_moderate_university()` in policies. Keep `search_path` pinned in `SECURITY DEFINER` functions and revoke `public` execute grants then grant to specific roles.
- Write migrations as new sequential files in `supabase/migrations/`. Never edit an already-applied migration for production; for pre-release fixes edit the latest migration only when appropriate and note it.
- Never commit `.env.local`, secrets, or real student data.

## Testing expectations

- Run typecheck, lint and production build for every change.
- For database/policy changes, extend the executable suite in `supabase/tests/rls_test.sql` and run `scripts/test-rls.sh`; verify manually against a staging Supabase instance when available. Never commit real user data or Storage objects.
- For operations/security changes, keep `docs/SECURITY.md`, `docs/OPERATIONS.md` and `docs/LAUNCH_CHECKLIST.md` in sync.
- For UI changes, verify `/ar` and `/en`, mobile and desktop, light and dark mode, keyboard focus, and both RTL/LTR.
