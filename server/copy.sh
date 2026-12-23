#!/bin/sh
# Copies the live portal's data and files from Supabase to this server:
#   sh copy.sh
# Asks for a Supabase access token (Supabase → Account → Access tokens; not
# shown as you type, held only while this runs — delete the token in
# Supabase afterwards). Empties the server's database first, then copies
# every table with the staff password hashes (so nobody needs a new
# password) and compares every row; then the library's files and the
# consent signatures. Only reads Supabase. Prints counts, never data.
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
DENO="${DENO:-$HOME/bin/deno}"
[ -f "$HPF/env" ] || { echo "Run setup.sh first."; exit 1; }
set -a; . "$HPF/env"; set +a
# Web terminals may send an Enter before the pasted text, or wrap it in
# paste markers: skip empty lines, strip markers and spaces, and check the shape.
SUPABASE_ACCESS_TOKEN=""
stty -echo 2>/dev/null || true
while :; do
  printf 'Supabase access token (not shown), then Enter: ' >&2
  read -r line || { stty echo 2>/dev/null || true; echo; echo "No token given."; exit 1; }
  printf '\n' >&2
  SUPABASE_ACCESS_TOKEN=$(printf '%s' "$line" | sed 's/\x1b\[20[01]~//g' | tr -d '[:space:]')
  case "$SUPABASE_ACCESS_TOKEN" in
    "") continue ;;
    sbp_*) break ;;
    *) echo "That doesn't look like a Supabase access token (they start with sbp_). Try again." >&2 ;;
  esac
done
stty echo 2>/dev/null || true
echo "Token received." >&2
export SUPABASE_ACCESS_TOKEN
# The API mustn't write while its database is being replaced.
[ -f "$HPF/api.pid" ] && kill "$(cat "$HPF/api.pid")" 2>/dev/null || true
cd "$HPF/app/mariadb"
echo "== The database (a few minutes)"
"$DENO" task --quiet copy --check-catalog --fresh --with-passwords
echo "== The files"
"$DENO" task --quiet copy-files
unset SUPABASE_ACCESS_TOKEN
echo "== Starting the API"
sh "$HPF/app/server/run-api.sh"
sleep 4
curl -fsS "http://127.0.0.1:${PORT:-8787}/functions/v1/api/health" && echo
echo "Done. Delete the access token in Supabase now (Account → Access tokens)."
