#!/usr/bin/env bash
# Run only against a disposable local PostgreSQL Docker container.
set -euo pipefail
export PG_TOOLS_CONTAINER=${1:?Pass the test container name} PGUSER=postgres
unset PGHOST PGPORT PGPASSWORD PGSSLMODE
tmp=$(mktemp -d)
export PGDATABASE="source_$(openssl rand -hex 6)" RESTORE_DATABASE="target_$(openssl rand -hex 6)"
export STORAGE_PATH="$tmp/images" RESTORE_STORAGE_PATH="$tmp/restored" BACKUP_DIR="$tmp/backups" STORAGE_DRIVER=local
sql() { docker exec "$PG_TOOLS_CONTAINER" psql -U postgres -XAt -v ON_ERROR_STOP=1 -d "$1" -c "$2"; }
sql postgres "CREATE DATABASE $PGDATABASE"
trap 'sql postgres "DROP DATABASE $PGDATABASE"; rm -rf "$tmp"' EXIT
sql postgres "CREATE DATABASE $RESTORE_DATABASE"
trap 'sql postgres "DROP DATABASE $PGDATABASE"; sql postgres "DROP DATABASE $RESTORE_DATABASE"; rm -rf "$tmp"' EXIT
id=photo-$(openssl rand -hex 16)
sql "$PGDATABASE" "CREATE TABLE demo_products(details jsonb);
  INSERT INTO demo_products VALUES(jsonb_build_object('gallery',jsonb_build_array('$id')));
  CREATE TABLE member_sessions(id int); INSERT INTO member_sessions VALUES(1);
  CREATE TABLE demo_stock(available int); INSERT INTO demo_stock VALUES(137)"
mkdir "$STORAGE_PATH"
if npm run --silent backup >"$tmp/log" 2>&1; then exit 1; fi
grep -q 'Missing photo variant' "$tmp/log"
for size in small medium large; do cp public/images/tea.webp "$STORAGE_PATH/$id-$size.webp"; done
archive=$(npm run --silent backup)
npm run --silent backup:verify -- "$archive"
export BACKUP_KEEP=2 BACKUP_STATUS_FILE="$tmp/status.json"
if flock -n "$BACKUP_DIR" bash deploy/nightly.sh >"$tmp/log" 2>&1; then exit 1; fi
first=$(bash deploy/nightly.sh)
second=$(bash deploy/nightly.sh)
test -d "$first"
test -d "$second"
mv "$STORAGE_PATH/$id-small.webp" "$tmp/hidden"
if bash deploy/nightly.sh >"$tmp/log" 2>&1; then exit 1; fi
grep -q '"ok":false' "$BACKUP_STATUS_FILE"
test -d "$first"
test -d "$second"
mv "$tmp/hidden" "$STORAGE_PATH/$id-small.webp"
third=$(bash deploy/nightly.sh)
test ! -e "$first"
test -d "$second"
test -d "$archive"
grep -q '"ok":true' "$BACKUP_STATUS_FILE"
test -z "$(find "$BACKUP_DIR" -name '.partial-*' -print -quit)"
npm run --silent restore -- "$third"
test "$(sql "$RESTORE_DATABASE" 'SELECT count(*) FROM member_sessions')" = 0
diff -r "$STORAGE_PATH" "$RESTORE_STORAGE_PATH"
test "$(sql "$RESTORE_DATABASE" 'SELECT available FROM demo_stock')" = 137
if RESTORE_STORAGE_PATH="$tmp/retry" npm run --silent restore -- "$archive" >"$tmp/log" 2>&1; then exit 1; fi
grep -q 'database is not empty' "$tmp/log"
echo damaged >>"$archive/$id-small.webp"
if npm run --silent backup:verify -- "$archive" >"$tmp/log" 2>&1; then exit 1; fi
grep -q 'Checksum mismatch' "$tmp/log"
echo "Recovery checks passed"
