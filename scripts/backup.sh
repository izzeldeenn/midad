#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# مِداد MIDĀD — PostgreSQL backup script
#
# Creates a checksummed custom-format dump of the `public` schema using
# pg_dump. Intended for a direct or session-pooler connection string
# (SUPABASE_DB_URL / DATABASE_URL). Supabase Auth and Storage metadata are
# covered by Supabase's own backups; Storage objects are copied separately
# (see docs/OPERATIONS.md).
#
# Usage:
#   SUPABASE_DB_URL="postgresql://..." scripts/backup.sh
#
# Optional env:
#   BACKUP_DIR             (default: <repo>/backups)
#   BACKUP_RETENTION_DAYS  (default: 30, set 0 to disable pruning)
# ---------------------------------------------------------------------------
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="${BACKUP_DIR:-$ROOT_DIR/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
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

if [ -z "${SUPABASE_DB_URL:-}" ] && [ -z "${DATABASE_URL:-}" ]; then
  SUPABASE_DB_URL="$(read_env_value "SUPABASE_DB_URL" "$ENV_FILE")"
  DATABASE_URL="$(read_env_value "DATABASE_URL" "$ENV_FILE")"
fi
DB_URL="${SUPABASE_DB_URL:-${DATABASE_URL:-}}"

if [ -z "$DB_URL" ]; then
  echo "Error: SUPABASE_DB_URL or DATABASE_URL is required." >&2
  echo "Use a direct or session-pooler Postgres connection string." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  if command -v pg_config >/dev/null 2>&1; then
    PATH="$(pg_config --bindir):$PATH"
  fi
fi
if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Error: pg_dump is not installed." >&2
  exit 1
fi

if ! [[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]]; then
  echo "Error: BACKUP_RETENTION_DAYS must be a non-negative integer." >&2
  exit 1
fi

umask 077
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="$BACKUP_ROOT/midad-db-$TIMESTAMP"
DUMP_FILE="$BACKUP_DIR/database.dump"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_ROOT" "$BACKUP_DIR"

echo "Creating database backup in $BACKUP_DIR"
pg_dump \
  --dbname="$DB_URL" \
  --format=custom \
  --schema=public \
  --no-owner \
  --file="$DUMP_FILE"

if [ ! -s "$DUMP_FILE" ]; then
  echo "Error: backup file is empty." >&2
  exit 1
fi

(
  cd "$BACKUP_DIR"
  sha256sum "$(basename "$DUMP_FILE")" > "$(basename "$DUMP_FILE").sha256"
)

CHECKSUM="$(cut -d' ' -f1 "$DUMP_FILE.sha256")"
SIZE_BYTES="$(wc -c < "$DUMP_FILE" | tr -d ' ')"
PG_DUMP_VERSION="$(pg_dump --version)"

# Storage bucket + policy DDL lives in the `storage` schema and is not part of
# the public-schema dump. Keep a copy alongside the dump so restore can
# recreate policies that cascade-drop when public is rebuilt.
STORAGE_SETUP="$BACKUP_DIR/storage_setup.sql"
: > "$STORAGE_SETUP"
for storage_migration in \
  "$ROOT_DIR/supabase/migrations/0003_storage.sql" \
  "$ROOT_DIR/supabase/migrations/0005_artwork_storage.sql" \
  "$ROOT_DIR/supabase/migrations/0007_community_storage.sql"; do
  if [ -f "$storage_migration" ]; then
    printf '\n-- Source: %s\n' "$(basename "$storage_migration")" >> "$STORAGE_SETUP"
    cat "$storage_migration" >> "$STORAGE_SETUP"
  fi
done
chmod 600 "$STORAGE_SETUP"

cat > "$BACKUP_DIR/metadata.json" <<EOF
{
  "created_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "schema": "public",
  "format": "custom",
  "file": "database.dump",
  "size_bytes": $SIZE_BYTES,
  "sha256": "$CHECKSUM",
  "storage_setup": "storage_setup.sql",
  "pg_dump": "$PG_DUMP_VERSION"
}
EOF
chmod 600 "$BACKUP_DIR/metadata.json"

if [ "$RETENTION_DAYS" -gt 0 ]; then
  find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d \
    -name 'midad-db-*' -mtime "+$RETENTION_DAYS" -print0 |
    xargs -0 -r rm -rf --
fi

echo "Backup complete: $DUMP_FILE ($SIZE_BYTES bytes)"
echo "SHA-256: $CHECKSUM"
echo "Note: Supabase Auth/Storage metadata and Storage object files are not"
echo "included in this dump; configure Supabase backups/PITR and a separate"
echo "Storage copy as described in docs/OPERATIONS.md."
