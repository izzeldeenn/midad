# Contributing to مِداد MIDĀD

شكرًا لاهتمامك بالمساهمة في مِداد. المشروع مفتوح المصدر ويُبنى بمشاركة المجتمع، مع الحفاظ على جودة الكود والأمان والخصوصية.

## Before you start

1. Read [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md) — especially the "ما لا يستهدفه الإصدار الأول" section to avoid scope creep.
2. Read [`ARCHITECTURE.md`](./ARCHITECTURE.md), [`DATABASE.md`](./DATABASE.md) and [`SECURITY.md`](./SECURITY.md).
3. Check open issues / discuss significant changes before starting large work.
4. Skim [`LAUNCH_CHECKLIST.md`](./LAUNCH_CHECKLIST.md) and [`OPERATIONS.md`](./OPERATIONS.md) for launch/security constraints.

## Development setup

```bash
npm install
cp .env.example .env.local   # fill Supabase values
npm run dev
```

Apply migrations and seed to your Supabase project (see [`DATABASE.md`](./DATABASE.md)). Without credentials, public pages still run and protected pages show setup notices.

Useful checks before opening a PR:

```bash
npm run check          # ESLint + TypeScript
npm run build          # production build
bash scripts/test-rls.sh   # executable RLS/permissions tests (local PostgreSQL)
```

## Coding guidelines

- **TypeScript strict** everywhere; prefer explicit domain types from `@midad/database` / `@midad/shared`.
- **Translations:** every user-facing string must exist in both `apps/web/messages/ar.json` and `apps/web/messages/en.json`. Do not hardcode copy in components. Keep error keys in `errors`.
- **RTL/LTR:** use logical CSS utilities and verify both `/ar` and `/en`. Avoid absolute left/right unless intentional (e.g. decorative elements).
- **Design tokens:** use CSS variables from `globals.css`; ensure light and dark mode look correct.
- **Server Actions:** validate with shared Zod schemas, translate errors with `getErrorMessage`, return `FormState` for forms, and use `redirect` for navigation. Only async functions may be exported from `"use server"` files.
- **Data fetching:** use the request-scoped server client (RLS applies). Use the service-role client only for trusted operations like account deletion, and never expose it to the client.
- **Next.js 16:** read the bundled docs in `node_modules/next/dist/docs/` when unsure. Use `proxy.ts` (not `middleware.ts`) and await async `params`/`searchParams`/`cookies()`.

## Database changes

- Add a new migration file `supabase/migrations/000N_description.sql`; do not rewrite history of already-applied migrations.
- Every new table: UUID primary key, foreign keys, indexes for common lookups, `timestamptz` defaults, and **RLS enabled with explicit policies**.
- Prefer RPCs (`SECURITY DEFINER` with pinned `search_path`, explicit grants) for privileged multi-table operations.
- Update [`DATABASE.md`](./DATABASE.md) and add assertions to `supabase/tests/rls_test.sql` (run `scripts/test-rls.sh`) when schema/policies change.
- Never seed real personal data or fake user accounts. Use fictional/placeholder test fixtures only in tests.

## Commit & pull request process

1. Fork the repository and create a branch from `main` (e.g. `feat/artworks-upload`, `fix/i18n-rtl-spacing`).
2. Keep commits focused and messages in imperative mood; Arabic or English are both acceptable.
3. Fill the PR description: what changed, why, screenshots for UI changes (light/dark, ar/en), and how it was tested.
4. Ensure CI (lint, typecheck, build, RLS tests, smoke test) passes.
5. Request review; at least one maintainer approval is required before merge.

## Good first contributions

- Improve Arabic/English copy and accessibility labels.
- Improve policy copy/clarity in both languages (keep `ar.json`/`en.json` structurally identical and update `policies.common.updatedDate`).
- Extend RLS/permission tests or small UI polish/accessibility fixes.
- Improve responsive polish and reduced-motion support.
- Documentation improvements and setup troubleshooting.

## Code of conduct

Respect artistic difference and freedom of expression. Harassment, discrimination and plagiarism are not tolerated. By contributing you agree that your code is licensed under AGPL-3.0-or-later (pending final legal review) and that original documentation/content contributions may be shared under CC BY-SA 4.0 with your consent.
