#!/bin/sh
# Keeps the portal's API running on HPF Kenya's server. Cron runs this every
# minute (crontab.txt): if the API answers, nothing happens; if not, it is
# started again. Nothing here needs root.
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
DENO="${DENO:-$HOME/bin/deno}"
mkdir -p "$HPF/logs"
. "$HPF/env"
# Automatic updates (auto-update.sh on|off): look for a new version four times an hour.
if [ -f "$HPF/auto-update.on" ] && [ -z "${HPF_UPDATING:-}" ]; then
  case "$(date +%M)" in
    03 | 18 | 33 | 48) nohup sh "$HPF/app/server/auto-update.sh" run >/dev/null 2>&1 & ;;
  esac
fi
# While an update restarts the API, leave it alone (10 minutes at most).
if [ -z "${HPF_UPDATING:-}" ] && [ -n "$(find "$HPF/updating" -mmin -10 2>/dev/null)" ]; then exit 0; fi
if curl -fsS -m 5 "http://127.0.0.1:${PORT:-8787}/functions/v1/api/health" >/dev/null 2>&1; then exit 0; fi
# Not answering: stop what may be left of it, then start it again.
if [ -f "$HPF/api.pid" ]; then kill "$(cat "$HPF/api.pid")" 2>/dev/null || true; sleep 1; fi
cd "$HPF/app/supabase/functions/api"
set -a; . "$HPF/env"; set +a
# Only what the API needs: the network, its settings, its code, the files
# folder, and the server's mail program (MAIL_PROVIDER=sendmail).
nohup "$DENO" run --allow-net --allow-env --allow-read --allow-write="$HPF_FILES_DIR" \
  --allow-run="${MAIL_SENDMAIL:-/usr/sbin/sendmail}" --cached-only index.ts \
  >>"$HPF/logs/api.log" 2>&1 &
echo $! >"$HPF/api.pid"
echo "$(date -u +%FT%TZ) started the API (pid $!)" >>"$HPF/logs/run-api.log"
