#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
: "${BACKUP_DIR:?Set BACKUP_DIR to an existing private directory}"
test -d "$BACKUP_DIR" || { echo 'Backup directory unavailable' >&2; exit 1; }
exec flock -n "$BACKUP_DIR" node server/backup.mjs scheduled
