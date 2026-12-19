# Operations — مِداد MIDĀD

Operational runbook for running MIDĀD in staging and production: environments, monitoring, backups/restores and incident response.

## 1. Environments & secrets

- Use **separate Supabase projects** for local/staging and production, with separate keys and storage buckets.
- Required production environment variables:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
  - `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) — server-only, required for account deletion and storage cleanup
  - `NEXT_PUBLIC_SITE_URL` — canonical HTTPS origin, no trailing slash
- Never prefix the secret key with `NEXT_PUBLIC_`, never commit `.env.local`, and rotate secrets immediately if they leak.
- In Supabase **Authentication → URL Configuration**, set the Site URL and add `https://<domain>/auth/callback` to Redirect URLs for each environment.
- Keep staging and production databases separate; apply migrations to staging first, run the RLS test suite and smoke test, then promote.

## 2. Health check & monitoring

`GET /api/health` is the primary uptime probe:

- Returns `200` with `{ "status": "ok", "checks": { "app": "ok", "database": "ok" }, "timestamp": "..." }` when env vars are configured and the Supabase REST endpoint responds.
- Returns `503` with `status: "degraded"` when configuration is missing or the database check fails/times out (3.5s timeout). No secrets or error internals are returned.
- Responses send `Cache-Control: no-store, max-age=0`.
- Configure an external uptime monitor (every 1–5 minutes) against `https://<domain>/api/health`, alerting on any non-200 status or timeout.

### Structured logs

`apps/web/lib/logger.ts` emits single-line JSON events (`ts`, `level`, `event`, plus redacted fields) to stdout/stderr:

```json
{"ts":"2026-12-19T10:00:00.000Z","level":"warn","event":"health_check_degraded","database":"timeout"}
```

- Sensitive keys (`password`, `secret`, `token`, `key`, `authorization`, `cookie`, `email`) are redacted automatically, but never pass request bodies or credentials to `logEvent`.
- Collect logs with the hosting provider's log drain or any JSON log collector; alert on repeated `health_check_degraded` events.

### Rate limiting

Server Actions enforce fixed-window in-memory limits (`apps/web/lib/rate-limit.ts`):

| Scope | Limit |
| --- | --- |
| Login (per IP) | 15 / minute |
| Register (per IP) | 5 / 10 minutes |
| Forgot password (per IP) | 5 / 15 minutes |
| Reset password (per IP) | 10 / 15 minutes |
| Create post / comment / report (per user) | 12 / 10 min · 30 / 5 min · 10 / hour |
| Reactions / bookmarks / follows (per user) | 120 / min · 120 / min · 60 / min |
| Create / update / delete artwork (per user) | 15 / 10 min · 40 / 10 min · 40 / 10 min |
| Profile / image / membership settings (per user) | 30 / 10 min each |
| Verification request (per user) | 10 / hour |
| Moderation actions (per moderator) | 60 / minute |
| Challenges: create / update / delete / status (per user) | 10 / hour · 30 / 10 min · 10 / hour · 30 / 10 min |
| Challenge submit / withdraw / vote (per user) | 10 / hour · 30 / 10 min · 120 / minute |
| Critique request / add / close / delete / helpful (per user) | 10 / hour · 20 / 5 min · 30 / 10 min · 60 / 5 min · 60 / 5 min |
| Exhibitions: create / update / delete / status (per user) | 10 / hour · 30 / 10 min · 10 / hour · 30 / 10 min |
| Exhibition add / remove artwork (per user) | 60 / 10 min each |
| Ambassador appoint / remove (per user) | 30 / hour · 60 / hour |
| Learning: path create / update / delete (per user) | 10 / hour · 30 / 10 min · 10 / hour |
| Learning: course create / update / delete (per user) | 10 / hour · 30 / 10 min · 10 / hour |
| Learning: lesson create / update / delete (per user) | 20 / hour · 40 / 10 min · 20 / hour |
| Learning: resource add / delete, bookmark, completion (per user) | 30 / 10 min · 40 / 10 min · 120 / min · 120 / min |
| Learning: rate lesson (per user) | 60 / 10 min |
| Marketplace: create / update / delete product (per user) | 10 / hour · 40 / 10 min · 20 / hour |
| Marketplace: delete image / send inquiry (per user) | 60 / 10 min · 20 / hour |
| Collaboration: create / update / delete project (per user) | 10 / hour · 40 / 10 min · 20 / hour |
| Collaboration: apply / review application (per user) | 20 / hour · 60 / 10 min |
| Events: create / update / delete event (per user) | 10 / hour · 40 / 10 min · 20 / hour |
| Events: upload media / delete media (per user) | 30 / hour · 60 / hour |
| Events: register / cancel registration (per user) | 30 / 10 min each |
| Art games: save score (per user) | 30 / 10 min |

Notes:

- The limiter is per Node instance and resets on deploy/restart. It is a baseline for a single instance. If deployed on serverless/multi-instance hosting, configure a shared limiter (Upstash/Redis or edge WAF) and Supabase Auth rate limits, because each instance keeps its own counters.
- Localhost/proxy headers are trusted for IP extraction (`x-forwarded-for`, `x-real-ip`, `cf-connecting-ip`); ensure your hosting proxy overwrites these headers from clients.
- If signup abuse appears, enable Supabase Auth CAPTCHA/Turnstile and consider an edge challenge.

## 3. Backups

### Database backup

`scripts/backup.sh` creates a checksummed custom-format `pg_dump` of the `public` schema plus a copy of the Storage bucket/policy DDL:

```bash
export SUPABASE_DB_URL="postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres"
scripts/backup.sh
```

- Output goes to `backups/midad-db-<UTC timestamp>/` (gitignored, mode 700): `database.dump`, `database.dump.sha256`, `metadata.json`, `storage_setup.sql`.
- Default retention is 30 days; override with `BACKUP_RETENTION_DAYS` (set `0` to keep all).
- Use a direct or session-pooler connection string, not the transaction pooler.
- Schedule it daily from a trusted environment (CI/cron/operator machine) and copy artifacts to encrypted off-site storage. Test that the script can read credentials from the environment or `apps/web/.env.local` (`SUPABASE_DB_URL`).

### Auth, Storage & platform backups

- Enable **Supabase backups / Point-in-Time Recovery (PITR)** on the production project. Supabase's managed backups cover Auth (`auth.users`) and Storage metadata, which are outside the `public` schema dump.
- Storage **objects** (bucket files) are not included in the SQL dump. Back them up separately:
  - Supabase Dashboard → Storage → download/sync, or
  - Use the Supabase Storage S3-compatible endpoint with `aws s3 sync` / `rclone` for each bucket (`avatars`, `artworks`, `posts`) to encrypted off-site storage.

```bash
# Example with rclone configured for the Supabase project's S3 endpoint
rclone sync supabase:avatars  offsite:midad/avatars
rclone sync supabase:artworks offsite:midad/artworks
rclone sync supabase:posts    offsite:midad/posts
rclone sync supabase:learning offsite:midad/learning
rclone sync supabase:products offsite:midad/products
rclone sync supabase:events   offsite:midad/events
```

### Restore & drill

`scripts/restore.sh` restores a backup into an existing target database. It is **destructive** for the target `public` schema and requires explicit confirmation:

```bash
CONFIRM_RESTORE=restore \
TARGET_DB_URL="postgresql://postgres:<password>@db.<staging-ref>.supabase.co:5432/postgres" \
scripts/restore.sh backups/midad-db-20260101T000000Z
```

What it does:

1. Verifies the SHA-256 checksum.
2. Drops and recreates the target `public` schema (cascading dependent objects, including Storage policies).
3. Restores the dump in a single transaction (`--no-owner`).
4. Re-grants schema usage to `anon`, `authenticated` and `service_role`.
5. Re-applies `storage_setup.sql` to restore bucket definitions and Storage policies.

Drill before launch and at least quarterly:

1. Restore the latest backup into a **staging** Supabase project.
2. Restore Auth/Storage data using Supabase's backup tooling if testing full disaster recovery, and copy Storage objects back.
3. Run `scripts/test-rls.sh` locally for policy assertions and `scripts/smoke-test.sh https://<staging-domain>` against the restored staging app.
4. Sign in with a test account, verify profile/artworks/feed/moderation, private images via signed URLs, and account export.
5. Record the drill date, backup timestamp, restore duration and any issues.

## 4. Deployment & rollback

1. Take a fresh backup (and confirm Supabase PITR is enabled) before applying new migrations.
2. Apply new migrations from `supabase/migrations/` in order and regenerate combined SQL (`apply_all.sql`, plus a phase-specific file when appropriate — Phase 6 uses `apply_phase6.sql` for migrations `0010`–`0016`).
3. Deploy the matching app build; run `npm run check` and `npm run build` in CI before promoting.
4. Run the smoke test:

```bash
scripts/smoke-test.sh https://<domain>
```

For local production smoke without Supabase credentials: `SMOKE_ALLOW_DEGRADED=1 scripts/smoke-test.sh http://localhost:3000`.

Rollback:

- App rollback: redeploy the previous build. Code changes are expected to be backward-compatible with additive migrations.
- Database rollback: prefer forward-fix migrations. If data loss/corruption occurs, restore into staging first, then restore production from backup/PITR following the drill steps; announce maintenance if needed.
- If a security issue is found, rotate Supabase keys (publishable + secret) and redeploy with new env values; rotate `NEXT_PUBLIC_SITE_URL`/redirect configuration if domains are affected.

## 5. Incident response

1. **Detect** — uptime alert on `/api/health`, hosting error alert, or user reports via the in-app report flow / official channels.
2. **Triage** — confirm scope (availability, data exposure, abuse/spam, account compromise). Check structured logs and Supabase logs.
3. **Contain** — use moderation tools (`/admin`) to remove content or restrict profiles; disable signup or enable CAPTCHA in Supabase Auth if abuse is ongoing; rotate exposed secrets immediately; scale/restart if the database is timing out.
4. **Preserve** — export relevant `audit_logs`, `moderation_actions` and `reports` rows before cleanup; do not delete evidence unless required.
5. **Recover** — restore from backup/PITR if data integrity is affected; verify with the restore drill and smoke test.
6. **Follow-up** — document the incident, root cause, timeline, affected users, and remediation; add RLS tests or monitoring for the failure mode.

## 6. Policies, content and abuse reporting

- Public policy pages render from `apps/web/messages/{ar,en}.json` under `policies` at `/ar|en/privacy`, `/terms`, `/copyright` and `/safety`. Keep both dictionaries structurally identical when editing; update `common.updatedDate` when policies change.
- The abuse-reporting path is available to any signed-in member on posts, comments, artworks and profiles via the Report dialog; the safety page and report dialog link each other. Moderators review reports under `/{locale}/admin`.
- Before launch, publish the official operator contact channel(s) referenced by the policies (the policy text intentionally avoids inventing contact details) and add it to the footer/safety page if required by the legal review.
- Initial community content should be real seeded/operator content (announcement, guidelines explanation) — never fake user accounts or fabricated artworks. Create the operator account, grant `administrator` per README, and publish the first announcement manually after launch checks pass.
