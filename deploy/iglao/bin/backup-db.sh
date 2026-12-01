#!/usr/bin/env bash
# Tamurt Jobs — encrypted dump of the PRODUCTION database (Supabase), kept on the server and,
# if configured, copied off-site. Run by root from /etc/cron.d/tamurt-jobs-backup.
#
# Settings: /etc/tamurt-jobs/backup.env (root:root, 600), never in the repository:
#   PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE   connection to the Supabase database
#                                                    (Supabase → Connect → Session pooler), PGSSLMODE=require
#   BACKUP_AGE_RECIPIENT=age1…    PUBLIC key: the server can encrypt but never decrypt a backup;
#                                 the private key stays offline with the owner
#   BACKUP_DIR=/var/backups/tamurt-jobs   (default)
#   BACKUP_KEEP_DAYS=14                   (default)
#   BACKUP_RCLONE_REMOTE=remote:path      (optional: off-site copy with rclone, configured by root)
#   BACKUP_HEARTBEAT_URL=https://…        (optional: pinged after a successful backup)
#   PG_DUMP=pg_dump                       (pg_dump of the server's major version, 17 for Supabase)
set -euo pipefail

ENV_FILE="${BACKUP_ENV_FILE:-/etc/tamurt-jobs/backup.env}"
log() { if command -v logger > /dev/null; then logger -t tamurt-jobs-backup "$*"; fi; echo "tamurt-jobs-backup: $*"; }
fail() { log "database: FAILED — $*"; exit 1; }

[ -r "$ENV_FILE" ] || fail "settings file $ENV_FILE not readable"
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a
# The password travels in the environment (readable by root only), never on a command line.
for v in PGHOST PGUSER PGPASSWORD PGDATABASE BACKUP_AGE_RECIPIENT; do [ -n "${!v:-}" ] || fail "$v missing in $ENV_FILE"; done
export PGSSLMODE="${PGSSLMODE:-require}"
command -v age > /dev/null || fail "age is not installed (apt-get install age)"

dir="${BACKUP_DIR:-/var/backups/tamurt-jobs}/db"
keep="${BACKUP_KEEP_DAYS:-14}"
umask 077
install -d -m 700 "$dir"
out="$dir/tamurt-jobs-db-$(date -u +%Y%m%dT%H%M%SZ).dump.age"

# Custom format (compressed, restorable table by table), without owners or grants of the hosted
# project; encrypted on the fly: no clear copy ever touches the disk.
"${PG_DUMP:-pg_dump}" --format=custom --no-owner --no-privileges | age -r "$BACKUP_AGE_RECIPIENT" -o "$out.part" || {
  rm -f "$out.part"
  fail "pg_dump or encryption failed"
}
[ -s "$out.part" ] || { rm -f "$out.part"; fail "empty dump"; }
mv "$out.part" "$out"
find "$dir" -name 'tamurt-jobs-db-*.dump.age' -mtime +"$keep" -delete

if [ -n "${BACKUP_RCLONE_REMOTE:-}" ]; then
  rclone copy "$out" "$BACKUP_RCLONE_REMOTE/db/" || fail "off-site copy failed (local copy kept: $out)"
fi
log "database: OK $(basename "$out") ($(du -h "$out" | cut -f1))"
if [ -n "${BACKUP_HEARTBEAT_URL:-}" ]; then curl -fsS -m 10 "$BACKUP_HEARTBEAT_URL" > /dev/null || log "heartbeat not reached"; fi
