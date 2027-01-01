#!/bin/sh
# Puts the newest pages built for this server (the server-pages branch,
# built by GitHub from the mariadb branch) into a folder of the site:
#   sh update-pages.sh            → public_html/trial   (the trial)
#   sh update-pages.sh live       → public_html         (the switch, phase 5's last step)
# What was there is kept first as ~/hpf/pages-before-YYYYMMDD-HHMMSS.tar.gz.
set -eu
# The web server must be able to read the pages (setup.sh keeps its own files private).
umask 022
HPF="${HPF_HOME:-$HOME/hpf}"
SITE="${HPF_SITE:-$HOME/domains/humanpracticekenya.org/public_html}"
REPO="${HPF_REPO:-https://github.com/khaima/Learning-portal.git}"
case "${1:-trial}" in
  trial) dest="$SITE/trial" ;;
  live) dest="$SITE" ;;
  *) echo "usage: update-pages.sh [trial|live]" >&2; exit 2 ;;
esac
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
git clone -q --depth 1 --branch server-pages "$REPO" "$work/pages"
[ -f "$work/pages/index.html" ] && [ -f "$work/pages/BUILD" ] || { echo "the pages branch looks wrong — nothing changed"; exit 1; }
# auto-update.sh says which version it checked: never another one.
[ -z "${HPF_PAGES_EXPECT:-}" ] || [ "$(cat "$work/pages/BUILD")" = "$HPF_PAGES_EXPECT" ] || { echo "the pages branch holds another version — nothing changed"; exit 1; }
rm -rf "$work/pages/.git"
mkdir -p "$dest"
stamp=$(date +%Y%m%d-%H%M%S)
if [ -n "$(ls -A "$dest" 2>/dev/null)" ]; then
  kept="${HPF_PAGES_BACKUP:-$HPF/pages-before-$stamp.tar.gz}"
  tar -czf "$kept" -C "$dest" --exclude=./hpf --exclude=./trial .
  echo "kept what was there: $kept"
fi
# Copy over what's there (other files of the site stay), new files first, pages last.
cd "$work/pages"
find . -type d -exec mkdir -p "$dest/{}" \;
find . -type f ! -name '*.html' ! -name 'sw.js' -exec cp -p {} "$dest/{}" \;
find . -type f \( -name '*.html' -o -name 'sw.js' \) -exec cp -p {} "$dest/{}" \;
# Readable by the web server, whatever the copy kept: folders 755, files 644.
find . -type d -exec chmod 755 "$dest/{}" \;
find . -type f -exec chmod 644 "$dest/{}" \;
# What the build holds, top level only (switch.sh uses it to find leftovers).
ls -A . >"$HPF/pages-top-${1:-trial}.txt"
echo "pages $(cat BUILD) are in $dest"
