#!/usr/bin/env bash
# Tamurt Jobs — deploys a standalone release to a Plesk web hosting (Node.js run by Phusion
# Passenger) over SFTP only: no root access, no systemd, no shell command on the server.
#
#   1. the release is uploaded into <app>/releases/<release> (the live site is not touched);
#   2. near-atomic swap by renaming: <app>/current -> <app>/rollback, the new folder -> <app>/current;
#   3. Passenger restarts the application when <app>/current/tmp/restart.txt changes;
#   4. the public health check must answer with the new release and a working database,
#      otherwise the previous release is put back automatically (exit code 1).
#
#   sftp-deploy.sh <release.tar.gz> <release id (commit, 12 characters)>
#
# Settings (environment):
#   PLESK_SFTP_HOST, PLESK_SFTP_USER       SFTP access of the subscription (Plesk → FTP access)
#   PLESK_SFTP_PORT=22
#   LFTP_PASSWORD                          password of that access (never on a command line), or
#   PLESK_SFTP_KEY_FILE                    private key file instead of a password
#   PLESK_KNOWN_HOSTS_FILE                 known_hosts line(s) of the server (host key is checked)
#   PLESK_APP_DIR=tamurt-jobs              folder of the application, relative to the SFTP home
#   HEALTH_URL=https://tamurtjobs.com/api/health
#   HEALTH_TRIES=36, HEALTH_DELAY=5        about 3 minutes for Passenger to start the new version
set -euo pipefail

pkg="${1:?usage: sftp-deploy.sh <release.tar.gz> <release id>}"
release="${2:?usage: sftp-deploy.sh <release.tar.gz> <release id>}"
[[ "$release" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || { echo "deploy: invalid release id" >&2; exit 2; }
: "${PLESK_SFTP_HOST:?PLESK_SFTP_HOST is required}" "${PLESK_SFTP_USER:?PLESK_SFTP_USER is required}"
: "${PLESK_KNOWN_HOSTS_FILE:?PLESK_KNOWN_HOSTS_FILE is required (the host key is always checked)}"
port="${PLESK_SFTP_PORT:-22}"
app="${PLESK_APP_DIR:-tamurt-jobs}"
health="${HEALTH_URL:-https://tamurtjobs.com/api/health}"
tries="${HEALTH_TRIES:-36}"
delay="${HEALTH_DELAY:-5}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
local_dir="$work/$release"
mkdir -p "$local_dir/tmp"
tar -xzf "$pkg" -C "$local_dir"
[ -f "$local_dir/server.js" ] || { echo "deploy: no server.js in the package" >&2; exit 1; }
find "$local_dir" -maxdepth 1 -name '.env*' -delete # server settings live in the Plesk panel only
printf '%s\n' "$release" > "$local_dir/RELEASE"
date -u +%Y-%m-%dT%H:%M:%SZ > "$local_dir/tmp/restart.txt"
date -u +%Y-%m-%dT%H:%M:%SZ > "$work/restart.txt"

ssh_cmd="ssh -a -x -p $port -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$PLESK_KNOWN_HOSTS_FILE"
if [ -n "${PLESK_SFTP_KEY_FILE:-}" ]; then
  ssh_cmd="$ssh_cmd -i $PLESK_SFTP_KEY_FILE -o PasswordAuthentication=no"
  open_cmd="open -u '$PLESK_SFTP_USER,' sftp://$PLESK_SFTP_HOST"
else
  : "${LFTP_PASSWORD:?LFTP_PASSWORD or PLESK_SFTP_KEY_FILE is required}"
  export LFTP_PASSWORD
  open_cmd="open --env-password -u '$PLESK_SFTP_USER' sftp://$PLESK_SFTP_HOST"
fi

# Runs lftp commands on the server; stops at the first failing command.
remote() {
  lftp -c "set cmd:fail-exit yes; set net:max-retries 3; set net:timeout 30; set net:reconnect-interval-base 5; \
set sftp:auto-confirm no; set sftp:connect-program \"$ssh_cmd\"; $open_cmd; $1"
}
exists() { remote "cls -d $1" > /dev/null 2>&1; }

healthy() {
  local i body
  for ((i = 1; i <= tries; i++)); do
    if body="$(curl -fsS --max-time 10 -H 'Cache-Control: no-cache' "$health" 2> /dev/null)" &&
      grep -q '"database":"ok"' <<< "$body" && grep -q "\"release\":\"$release\"" <<< "$body"; then
      echo "deploy: healthy ($body)"
      return 0
    fi
    sleep "$delay"
  done
  echo "deploy: no healthy answer from $health with release $release (last: ${body:-none})" >&2
  return 1
}

echo "deploy: uploading release $release to $app/releases/$release"
remote "mkdir -p -f $app/releases; rm -r -f $app/releases/$release; mirror -R --parallel=4 --no-perms --no-umask --no-symlinks $local_dir $app/releases/$release"

echo "deploy: switching $app/current to release $release"
first=true
if exists "$app/current"; then
  first=false
  remote "rm -r -f $app/rollback; mv $app/current $app/rollback"
fi
remote "mv $app/releases/$release $app/current; put $work/restart.txt -o $app/current/tmp/restart.txt"

if healthy; then
  # Only the live release and the one before it are kept on the hosting.
  remote "rm -r -f $app/releases; mkdir -p -f $app/releases" || true
  echo "deploy: release $release is live"
  exit 0
fi

if $first; then
  echo "deploy: FAILED — first release does not answer; nothing to roll back to" >&2
  exit 1
fi
echo "deploy: FAILED — rolling back to the previous release" >&2
remote "rm -r -f $app/releases/failed-$release; mv $app/current $app/releases/failed-$release; mv $app/rollback $app/current; put $work/restart.txt -o $app/current/tmp/restart.txt"
echo "deploy: previous release restored (the failed one is kept in $app/releases/failed-$release for diagnosis)" >&2
exit 1
