#!/bin/sh
# The portal's scheduled jobs (on Supabase: pg_cron). Usage: jobs.sh notifications | kobo
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
. "$HPF/env"
case "${1:-}" in
  notifications) path=notifications/run; limit=60 ;;
  kobo) path=kobo/sync/run; limit=120 ;;
  *) echo "usage: jobs.sh notifications|kobo" >&2; exit 2 ;;
esac
mkdir -p "$HPF/logs"
# The secret goes in a header from a file descriptor, never on the command line.
printf 'X-Cron-Secret: %s\n' "$NOTIFY_CRON_SECRET" | curl -sS -m "$limit" -o /dev/null -w "$(date -u +%FT%TZ) $1 %{http_code}\n" \
  -H @- -H 'Content-Type: application/json' -X POST --data '{}' \
  "http://127.0.0.1:${PORT:-8787}/functions/v1/api/$path" >>"$HPF/logs/jobs.log" 2>&1
