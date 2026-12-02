#!/usr/bin/env bash
# Tamurt Jobs — puts the previous release back on the Plesk hosting (swaps <app>/current and
# <app>/rollback) and restarts the application. Same settings as sftp-deploy.sh. Running it twice
# comes back to the release that was live before the first run.
set -euo pipefail
: "${PLESK_SFTP_HOST:?PLESK_SFTP_HOST is required}" "${PLESK_SFTP_USER:?PLESK_SFTP_USER is required}"
: "${PLESK_KNOWN_HOSTS_FILE:?PLESK_KNOWN_HOSTS_FILE is required}"
port="${PLESK_SFTP_PORT:-22}"
app="${PLESK_APP_DIR:-tamurt-jobs}"

ssh_cmd="ssh -a -x -p $port -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$PLESK_KNOWN_HOSTS_FILE"
if [ -n "${PLESK_SFTP_KEY_FILE:-}" ]; then
  ssh_cmd="$ssh_cmd -i $PLESK_SFTP_KEY_FILE -o PasswordAuthentication=no"
  open_cmd="open -u '$PLESK_SFTP_USER,' sftp://$PLESK_SFTP_HOST"
else
  : "${LFTP_PASSWORD:?LFTP_PASSWORD or PLESK_SFTP_KEY_FILE is required}"
  export LFTP_PASSWORD
  open_cmd="open --env-password -u '$PLESK_SFTP_USER' sftp://$PLESK_SFTP_HOST"
fi
remote() {
  lftp -c "set cmd:fail-exit yes; set net:max-retries 3; set net:timeout 30; set sftp:auto-confirm no; \
set sftp:connect-program \"$ssh_cmd\"; $open_cmd; $1"
}
remote "cls -d $app/rollback" > /dev/null 2>&1 || { echo "rollback: no previous release in $app/rollback" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
date -u +%Y-%m-%dT%H:%M:%SZ > "$work/restart.txt"
remote "rm -r -f $app/swap; mv $app/current $app/swap; mv $app/rollback $app/current; mv $app/swap $app/rollback; put $work/restart.txt -o $app/current/tmp/restart.txt"
echo "rollback: $app/current now holds the previous release ($(remote "cat $app/current/RELEASE" 2> /dev/null || echo unknown))"
