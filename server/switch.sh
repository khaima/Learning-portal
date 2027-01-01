#!/bin/sh
# The switch (docs/MARIADB-MIGRATION.md): moves the portal onto this server
# for good. Run it on switch night, AFTER the live portal is paused
# (Supabase → Edge Functions → Secrets: HPF_PAUSED = 1):
#   sh ~/hpf/app/server/switch.sh
# 1. a fresh copy of every table and file from Supabase (asks for a token),
# 2. the portal's pages on https://www.humanpracticekenya.org/ (what's there
#    is kept first in ~/hpf/pages-before-….tar.gz),
# 3. leftovers on the site that aren't part of the portal: listed, and
#    removed only if you type yes (they're in that backup either way),
# 4. emailed links may also lead to the old address (khaima.github.io).
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
SITE="${HPF_SITE:-$HOME/domains/humanpracticekenya.org/public_html}"
ask() { while :; do printf '%s ' "$1" >&2; read -r a || exit 1; a=$(printf '%s' "$a" | tr -d '[:space:]'); [ -n "$a" ] && { printf '%s' "$a"; return; }; done; }

echo "This replaces the server's data with a fresh copy from Supabase and puts the portal on www.humanpracticekenya.org."
[ "$(ask 'Is the live portal paused (HPF_PAUSED = 1 on Supabase)? Type yes:')" = yes ] || { echo "Stopped: pause it first."; exit 1; }

# Not while an automatic update runs, and none starts meanwhile (auto-update.sh).
if [ -z "${HPF_LOCKED:-}" ]; then
  exec 8>"$HPF/update.lock"
  flock -w 300 8 || { echo "An update is still running — try again in a few minutes."; exit 1; }
  export HPF_LOCKED=1
fi

git -C "$HPF/app" pull -q --ff-only
echo "code: $(git -C "$HPF/app" log -1 --format=%h)"

# Emailed links (set a new password) may lead to either address of the portal.
if ! grep -q 'khaima.github.io' "$HPF/env"; then
  sed -i "s#^PORTAL_URLS='\(.*\)'#PORTAL_URLS='\1,https://khaima.github.io/Learning-portal/'#" "$HPF/env"
  echo "settings: links may also lead to khaima.github.io/Learning-portal/"
fi

echo; echo "== 1. The final copy"
sh "$HPF/app/server/copy.sh"

echo; echo "== 2. The pages on www.humanpracticekenya.org"
sh "$HPF/app/server/update-pages.sh" live

echo; echo "== 3. Leftovers on the site"
# One name per line (names with spaces stay whole).
list="$HPF/leftovers.txt"
: >"$list"
ls -A "$SITE" | while IFS= read -r f; do
  grep -qxF -- "$f" "$HPF/pages-top-live.txt" && continue
  case "$f" in hpf|trial|.well-known|cgi-bin) continue ;; esac
  printf '%s\n' "$f" >>"$list"
done
if [ -s "$list" ]; then
  echo "Not part of the portal (kept in the backup above):"
  sed 's/^/  /' "$list"
  if [ "$(ask 'Remove them from the site? Type yes or no:')" = yes ]; then
    while IFS= read -r f; do [ -n "$f" ] && rm -rf -- "${SITE:?}/$f"; done <"$list"
    echo "removed."
  else
    echo "left as they are."
  fi
else
  echo "none."
fi
rm -f "$list"

echo; echo "== Done"
curl -fsS "http://127.0.0.1:${PORT:-8787}/functions/v1/api/health" && echo
echo "Open https://www.humanpracticekenya.org/ and sign in. Then: release the GitHub Pages build for the server, and re-register the Kobo webhook."
