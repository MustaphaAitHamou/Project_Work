#!/usr/bin/env bash
# Tamurt Jobs — encrypted archive of the files kept in Supabase Storage (CVs, verification
# documents, logos), which the database backups do not contain. Run by root from
# /etc/cron.d/tamurt-jobs-backup. The archive is encrypted on the fly: the files are never
# written in clear on the server.
#
# Settings:
#   /etc/tamurt-jobs/env         NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (the application's)
#   /etc/tamurt-jobs/backup.env  BACKUP_AGE_RECIPIENT (public key), BACKUP_DIR, BACKUP_FILES_KEEP_WEEKS (4),
#                                BACKUP_RCLONE_REMOTE (optional), BACKUP_FILES_HEARTBEAT_URL (optional)
set -euo pipefail

APP_ENV_FILE="${APP_ENV_FILE:-/etc/tamurt-jobs/env}"
ENV_FILE="${BACKUP_ENV_FILE:-/etc/tamurt-jobs/backup.env}"
BIN_DIR="${BIN_DIR:-/srv/tamurt-jobs/bin}"
log() { if command -v logger > /dev/null; then logger -t tamurt-jobs-backup "$*"; fi; echo "tamurt-jobs-backup: $*"; }
fail() { log "files: FAILED — $*"; exit 1; }

# An absent optional setting reads as empty (grep finds nothing: not an error under pipefail).
read_var() { { grep -E "^$1=" "$2" || true; } | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
[ -r "$APP_ENV_FILE" ] || fail "$APP_ENV_FILE not readable"
[ -r "$ENV_FILE" ] || fail "$ENV_FILE not readable"
url="$(read_var NEXT_PUBLIC_SUPABASE_URL "$APP_ENV_FILE")"
key="$(read_var SUPABASE_SECRET_KEY "$APP_ENV_FILE")"
recipient="$(read_var BACKUP_AGE_RECIPIENT "$ENV_FILE")"
[ -n "$url" ] && [ -n "$key" ] || fail "Supabase URL or secret key missing in $APP_ENV_FILE"
[ -n "$recipient" ] || fail "BACKUP_AGE_RECIPIENT missing in $ENV_FILE"
command -v age > /dev/null || fail "age is not installed (apt-get install age)"

dir="$(read_var BACKUP_DIR "$ENV_FILE")"
dir="${dir:-/var/backups/tamurt-jobs}/files"
weeks="$(read_var BACKUP_FILES_KEEP_WEEKS "$ENV_FILE")"
weeks="${weeks:-4}"
umask 077
install -d -m 700 "$dir"
out="$dir/tamurt-jobs-files-$(date -u +%Y%m%dT%H%M%SZ).tar.age"

# The secret key reaches the script through its environment only.
if ! NEXT_PUBLIC_SUPABASE_URL="$url" SUPABASE_SECRET_KEY="$key" node "$BIN_DIR/backup-storage.mjs" | age -r "$recipient" -o "$out.part"; then
  rm -f "$out.part"
  fail "download or encryption failed"
fi
mv "$out.part" "$out"
find "$dir" -name 'tamurt-jobs-files-*.tar.age' -mtime +"$((weeks * 7))" -delete

remote="$(read_var BACKUP_RCLONE_REMOTE "$ENV_FILE")"
if [ -n "$remote" ]; then rclone copy "$out" "$remote/files/" || fail "off-site copy failed (local copy kept: $out)"; fi
log "files: OK $(basename "$out") ($(du -h "$out" | cut -f1))"
heartbeat="$(read_var BACKUP_FILES_HEARTBEAT_URL "$ENV_FILE")"
if [ -n "$heartbeat" ]; then curl -fsS -m 10 "$heartbeat" > /dev/null || log "heartbeat not reached"; fi
