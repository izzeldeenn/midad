#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# مِداد MIDĀD — PostgreSQL restore script
#
# Restores a backup produced by scripts/backup.sh into an existing database.
# This is DESTRUCTIVE for the `public` schema in the target database.
#
# Usage:
#   CONFIRM_RESTORE=restore \
#   TARGET_DB_URL="postgresql://..." \
#   scripts/restore.sh backups/midad-db-20260101T000000Z
#
# Pass either a backup directory or the path to a `database.dump` file.
# ---------------------------------------------------------------------------
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: CONFIRM_RESTORE=restore TARGET_DB_URL=... $0 <backup-dir-or-dump>" >&2
  exit 1
fi

if [ "${CONFIRM_RESTORE:-}" != "restore" ]; then
  echo "Refusing to restore without CONFIRM_RESTORE=restore." >&2
  echo "This replaces the public schema in the target database." >&2
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/apps/web/.env.local"

read_env_value() {
  local key="$1" file="$2" line
  [ -f "$file" ] || return 0
  line="$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 || true)"
  [ -n "$line" ] || return 0
  line="${line#*=}"
  line="${line%$'\r'}"
  line="${line%\"}"
  line="${line#\"}"
  line="${line%\'}"
  line="${line#\'}"
  printf '%s' "$line"
}

if [ -z "${TARGET_DB_URL:-}" ]; then
  TARGET_DB_URL="$(read_env_value "SUPABASE_DB_URL" "$ENV_FILE")"
  if [ -z "$TARGET_DB_URL" ]; then
    TARGET_DB_URL="$(read_env_value "DATABASE_URL" "$ENV_FILE")"
  fi
fi
if [ -z "$TARGET_DB_URL" ]; then
  echo "Error: TARGET_DB_URL is required." >&2
  exit 1
fi

INPUT="$1"
if [ -d "$INPUT" ]; then
  BACKUP_DIR="$INPUT"
  DUMP_FILE="$BACKUP_DIR/database.dump"
else
  DUMP_FILE="$INPUT"
  BACKUP_DIR="$(dirname "$DUMP_FILE")"
fi

if [ ! -s "$DUMP_FILE" ]; then
  echo "Error: backup file not found or empty: $DUMP_FILE" >&2
  exit 1
fi

if ! command -v pg_restore >/dev/null 2>&1 || ! command -v psql >/dev/null 2>&1; then
  if command -v pg_config >/dev/null 2>&1; then
    PATH="$(pg_config --bindir):$PATH"
  fi
fi
if ! command -v pg_restore >/dev/null 2>&1 || ! command -v psql >/dev/null 2>&1; then
  echo "Error: pg_restore and psql are required." >&2
  exit 1
fi

if [ -f "$DUMP_FILE.sha256" ]; then
  echo "Verifying SHA-256 checksum"
  (
    cd "$BACKUP_DIR"
    sha256sum -c "$(basename "$DUMP_FILE").sha256"
  )
elif [ -f "$BACKUP_DIR/metadata.json" ]; then
  EXPECTED="$(sed -n 's/.*"sha256"[[:space:]]*:[[:space:]]*"\([0-9a-f]*\)".*/\1/p' "$BACKUP_DIR/metadata.json")"
  ACTUAL="$(sha256sum "$DUMP_FILE" | cut -d' ' -f1)"
  if [ -z "$EXPECTED" ] || [ "$EXPECTED" != "$ACTUAL" ]; then
    echo "Error: SHA-256 mismatch against metadata.json." >&2
    exit 1
  fi
  echo "Checksum matches metadata.json"
else
  echo "Warning: no checksum file found; continuing without verification." >&2
fi

echo "Rebuilding public schema (destructive)"
psql --dbname="$TARGET_DB_URL" -X -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
drop schema if exists public cascade;
create schema public;
SQL

echo "Restoring $DUMP_FILE into target public schema"
pg_restore \
  --dbname="$TARGET_DB_URL" \
  --schema=public \
  --no-owner \
  --single-transaction \
  "$DUMP_FILE"

echo "Restoring schema grants and storage policies"
psql --dbname="$TARGET_DB_URL" -X -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
do $$
declare
  role_name text;
begin
  foreach role_name in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = role_name) then
      execute format('grant usage on schema public to %I', role_name);
    end if;
  end loop;
end $$;
SQL

STORAGE_SETUP="$BACKUP_DIR/storage_setup.sql"
TEMP_STORAGE_SETUP=""
if [ ! -f "$STORAGE_SETUP" ]; then
  echo "Warning: storage_setup.sql missing from backup; using repository storage migrations." >&2
  TEMP_STORAGE_SETUP="$(mktemp /tmp/midad-storage-setup-XXXXXX.sql)"
  STORAGE_SETUP="$TEMP_STORAGE_SETUP"
  for storage_migration in \
    "$ROOT_DIR/supabase/migrations/0003_storage.sql" \
    "$ROOT_DIR/supabase/migrations/0005_artwork_storage.sql" \
    "$ROOT_DIR/supabase/migrations/0007_community_storage.sql"; do
    if [ -f "$storage_migration" ]; then
      cat "$storage_migration" >> "$STORAGE_SETUP"
    fi
  done
fi
if [ -s "$STORAGE_SETUP" ]; then
  psql --dbname="$TARGET_DB_URL" -X -v ON_ERROR_STOP=1 -f "$STORAGE_SETUP" >/dev/null
fi
if [ -n "$TEMP_STORAGE_SETUP" ]; then
  rm -f "$TEMP_STORAGE_SETUP"
fi

echo "Restore complete. Run scripts/smoke-test.sh against the restored environment"
echo "and verify authentication, storage and RLS behavior."
