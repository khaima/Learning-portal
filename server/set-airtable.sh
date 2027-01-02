#!/bin/sh
# Connects the portal on this server to Airtable, so the Staff dashboard and
# M&E's Airtable page show its records:   sh ~/hpf/app/server/set-airtable.sh
# It asks for an Airtable token (read-only: data.records:read and
# schema.bases:read), checks it with Airtable, keeps it in ~/hpf/env (only
# this account can read that file) and restarts the API. The token is never
# shown, logged or passed on a command line. Nothing in Airtable is changed.
set -eu
umask 077
HPF="${HPF_HOME:-$HOME/hpf}"
API="${HPF_AIRTABLE_API:-https://api.airtable.com/v0}"
[ -f "$HPF/env" ] || { echo "Run setup.sh first."; exit 1; }
echo "Paste the Airtable token here, then press Enter."
echo "Nothing will appear as you paste: that's normal."
trap 'stty echo 2>/dev/null || true' EXIT
trap 'exit 1' INT TERM
stty -echo 2>/dev/null || true
IFS= read -r token || true
stty echo 2>/dev/null || true
token=$(printf '%s' "$token" | tr -d ' \t\r')
if ! printf '%s' "$token" | grep -Eq '^pat[A-Za-z0-9]+\.[A-Za-z0-9]+$'; then
  echo "That doesn't look like an Airtable token (they start with pat and have a dot in the middle). Nothing was changed."; exit 1
fi
echo "Token received. Checking it with Airtable..."
out=$(mktemp "$HPF/airtable.XXXXXX")
trap 'rm -f "$out"; stty echo 2>/dev/null || true' EXIT
ask() { printf 'header = "Authorization: Bearer %s"\n' "$token" | curl -sS -m 20 -K - -o "$out" -w '%{http_code}' "$API$1" 2>/dev/null || true; }
# The programmes' bases (airtable.ts PROJECTS): their tables, and one record, must be readable.
bad=""
for b in "Base 0:appKrszB9B9sZ7Kbs" "QEP:appJZZxgNUEbh2Oi9" "Infrastructure:appayLMkXO4vCD41y" "SDP:appCxUs50qkzdJX7C"; do
  name=${b%%:*}; id=${b#*:}
  code=$(ask "/meta/bases/$id/tables")
  case "$code" in
    200) table=$(grep -o 'tbl[A-Za-z0-9]\{14\}' "$out" | head -n 1)
      if [ "$(ask "/$id/$table?pageSize=1")" = 200 ]; then echo "  $name: OK"; else echo "  $name: its records can't be read (scope data.records:read)"; bad=1; fi ;;
    401) echo "Airtable didn't accept that token. Nothing was changed."; exit 1 ;;
    403 | 404) echo "  $name: the token has no access to it"; bad=1 ;;
    *) echo "Airtable couldn't be reached (${code:-no answer}). Nothing was changed; try again in a minute."; exit 1 ;;
  esac
  sleep "${HPF_PAUSE:-1}"
done
[ -z "$bad" ] || { echo "Give the token access to every base above in Airtable, then run this again. Nothing was changed."; exit 1; }
tmp=$(mktemp "$HPF/env.XXXXXX")
grep -v '^AIRTABLE_TOKEN=' "$HPF/env" >"$tmp" || true
printf "\nAIRTABLE_TOKEN='%s'\n" "$token" >>"$tmp"
chmod 600 "$tmp" && mv "$tmp" "$HPF/env"
echo "Saved. Restarting the portal's API..."
# The API picks the new setting up when it starts again.
pid=$(cat "$HPF/api.pid" 2>/dev/null || true)
if [ -n "$pid" ]; then
  kill "$pid" 2>/dev/null || true
  n=0
  while kill -0 "$pid" 2>/dev/null && [ "$n" -lt 10 ]; do sleep 1; n=$((n + 1)); done
fi
sh "$HPF/app/server/run-api.sh"
. "$HPF/env"
n=0
while [ "$n" -lt 30 ]; do
  if curl -fsS -m 5 "http://127.0.0.1:${PORT:-8787}/functions/v1/api/health" >/dev/null 2>&1; then echo "Done: Airtable is connected."; exit 0; fi
  sleep 1; n=$((n + 1))
done
echo "The token is saved, but the API hasn't answered yet. It is started again within a minute; then look at the dashboard."
