#!/usr/bin/env bash
# Runs the executable RLS/permissions test suite against a disposable local
# PostgreSQL cluster (no Supabase project or cloud credentials required).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PGOPTIONS="-c client_min_messages=warning"
TMP_DIR="$(mktemp -d /tmp/midad-rls-XXXXXX)"
DATA_DIR="$TMP_DIR/data"
PORT="$(python3 - <<'PY'
import socket
s = socket.socket()
s.bind(("127.0.0.1", 0))
print(s.getsockname()[1])
s.close()
PY
)"

cleanup() {
  if [ -f "$DATA_DIR/postmaster.pid" ]; then
    pg_ctl -D "$DATA_DIR" -m immediate stop >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

if ! command -v initdb >/dev/null 2>&1; then
  if command -v pg_config >/dev/null 2>&1; then
    PG_BINDIR="$(pg_config --bindir)"
    export PATH="$PG_BINDIR:$PATH"
  else
    for candidate in /usr/lib/postgresql/*/bin; do
      if [ -x "$candidate/initdb" ]; then
        export PATH="$candidate:$PATH"
        break
      fi
    done
  fi
fi

for tool in initdb pg_ctl psql; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "Missing required tool: $tool" >&2
    exit 1
  fi
done

echo "Starting disposable PostgreSQL cluster in $TMP_DIR"
initdb -D "$DATA_DIR" --auth=trust --username=postgres --no-locale -E UTF8 >/dev/null
pg_ctl -D "$DATA_DIR" -l "$TMP_DIR/postgres.log" \
  -o "-p $PORT -c listen_addresses='' -c unix_socket_directories='$TMP_DIR' -c fsync=off" \
  start >/dev/null

PSQL=(psql -X -v ON_ERROR_STOP=1 -h "$TMP_DIR" -p "$PORT" -U postgres)

"${PSQL[@]}" -d postgres -c "create database midad_test;" >/dev/null

"${PSQL[@]}" -d midad_test -f "$ROOT_DIR/supabase/tests/stub_supabase.sql" >/dev/null

for migration in "$ROOT_DIR"/supabase/migrations/*.sql; do
  echo "Applying $(basename "$migration")"
  # The local test cluster has no pgcrypto extension package; gen_random_uuid()
  # is built into PostgreSQL 13+, so the extension statement is skipped here
  # only (it remains in migrations for real Supabase projects).
  sed '/^create extension if not exists "pgcrypto";/d' "$migration" |
    "${PSQL[@]}" -d midad_test >/dev/null
done

# Enum types created by migrations need USAGE after creation.
"${PSQL[@]}" -d midad_test >/dev/null <<'SQL'
do $$
declare
  t record;
begin
  for t in
    select typname
    from pg_type
    where typnamespace = 'public'::regnamespace
      and typtype = 'e'
  loop
    execute format(
      'grant usage on type public.%I to anon, authenticated, service_role',
      t.typname
    );
  end loop;
end $$;
SQL

echo "Running RLS tests"
if ! "${PSQL[@]}" -d midad_test -o /dev/null -f "$ROOT_DIR/supabase/tests/rls_test.sql"; then
  echo "RLS tests failed." >&2
  exit 1
fi

echo "All RLS tests passed."
