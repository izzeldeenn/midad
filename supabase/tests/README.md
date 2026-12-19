# Database tests

Executable RLS, permission and RPC tests for Phases 1–6 live in this directory.

## Running locally (no Supabase credentials required)

```bash
scripts/test-rls.sh
```

The script:

1. Starts a disposable local PostgreSQL 16 cluster in `/tmp`.
2. Loads `stub_supabase.sql` (minimal `auth`/`storage` schemas + test assertion helpers, plus `anon`, `authenticated`, `service_role` roles).
3. Applies all `supabase/migrations/*.sql` in order. The local stub skips the `pgcrypto` extension statement only (the test cluster may not ship that extension package; `gen_random_uuid()` is built into PostgreSQL 13+). Real Supabase projects keep the extension statement.
4. Runs `rls_test.sql` inside a single transaction that rolls back, then stops and deletes the cluster.

CI runs the same script on every push and pull request.

> `stub_supabase.sql` is for local/CI tests only. Never run it against a real Supabase project.

## Coverage

- Structural: RLS enabled on every `public` table.
- Identity & verification: direct profile reads limited to self/moderators; hidden academic fields masked by `get_public_profile`; private profiles hidden; role self-grant and verified membership insert denied; `set_my_memberships` behavior; scoped university moderator can approve only their own university; approval grants role and writes `audit_logs`.
- Artworks: owner-only writes; private/unlisted visibility via table reads and `get_artwork_detail`; public profile requirement; media metadata RLS; `search_artworks` visibility; cross-user update/delete denied.
- Community: post visibility/feed/search/detail rules; linking another user's artwork rejected; comments readable only on viewable posts; reactions/bookmarks/follows RPC auth, visibility checks, self-follow rejection and counter updates; bookmark privacy.
- Phase 5 challenges & critique: moderator-only creation, draft hiding, owned public artwork/category rules, withdraw/resubmit, bounded voting/no self-votes, winner awards on close, critique request/critique visibility, helpful marking award and deletion rules.
- Phase 5 exhibitions & ambassadors: scoped moderator creation, draft hiding, public-artwork-only curation, duplicate rejection, publish/archive/republish transitions, empty publish rejection, `exhibition_featured` award, private-artwork hiding from public RPCs, ambassador scope checks, soft deactivation, private-profile gating and inactive row visibility.
- Phase 6 learning & marketplace: learning authoring permissions, draft path/course/lesson hiding, resources visibility, saved bookmarks/progress/ratings privacy and aggregation, `learning_contributor` award; product draft hiding, product inquiries privacy, and `review_report` archiving reported products.
- Phase 6 collaboration, events & games: project owner auto-membership, open-project application rules and duplicate rejection, review authorization, capacity-driven `in_progress` transition, draft project hiding; event draft hiding, registration status/capacity checks, cancellation and `event_organizer`/`active_member` awards; game key/score validation, achievement awards, score privacy and private-profile leaderboard filtering.
- Phase 6 storage: learning/product/event folder ownership, visibility gating for private objects and manager-only uploads.
- Reports & moderation: self-only reports, duplicate open report rejection, reporter/moderator visibility, non-moderator denial, `review_report` content removal, `moderation_actions` + `audit_logs` entries.
- Storage: avatar/artwork/post/learning/product/event folder ownership; owned resource requirement; private media hidden from anon/other users; public media readable by anon on public profiles.
- Account deletion: cascades from `auth.users` to profile, artworks, posts and related Phase 6 rows.

## Manual verification against a real Supabase instance

When a staging Supabase project is available:

1. Apply `supabase/apply_all.sql` (or migrations + `seed.sql`) in the SQL Editor / `supabase db push`. Existing Phase 5 projects can apply `supabase/apply_phase6.sql` instead.
2. Run `scripts/smoke-test.sh https://<staging-domain>` against the deployed staging app (checks headers, CSP nonce, policies, health, login redirects).
3. Walk through public registration, onboarding, artwork/post upload, private signed URLs, comments/interactions, challenge submit/vote, learning lesson/bookmark/rating, product inquiry, project application, event registration, game score, report → moderation, account export and account deletion.
4. Record results in [`docs/LAUNCH_CHECKLIST.md`](../../docs/LAUNCH_CHECKLIST.md).
