#!/bin/sh
# Tests auto-update.sh with the real server scripts, on a made-up portal in a
# temporary folder: git repositories, a small API that really runs, and a
# stand-in for GitHub's answers and the mail program. Run: sh auto-update_test.sh
set -u
here=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
PORT_API=${HPF_TEST_PORT:-18787}; PORT_GH=$((PORT_API + 1))
# run-api.sh starts an update at certain minutes: here the minute is the test's, never the real one.
mkdir "$T/bin"; echo 07 >"$T/minute"; real_date=$(command -v date)
printf '#!/bin/sh\n[ "$1" = +%%M ] && exec cat "%s"\nexec "%s" "$@"\n' "$T/minute" "$real_date" >"$T/bin/date"; chmod 755 "$T/bin/date"
PATH="$T/bin:$PATH"; export PATH
export HPF_HOME="$T/hpf" HPF_SITE="$T/site" HPF_REPO="$T/origin" HPF_START_WAIT=8
export DENO="${DENO:-$(command -v deno)}"
export HPF_GITHUB_API="http://127.0.0.1:$PORT_GH"
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.test GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.test
fails=0; mock=""
cleanup() { kill "$(cat "$HPF_HOME/api.pid" 2>/dev/null)" $mock 2>/dev/null; sleep 1; rm -rf "$T"; }
trap cleanup EXIT
check() { # <what> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected '$2', got '$3'"; fails=$((fails + 1)); fi
}
api() { curl -s -m 5 "http://127.0.0.1:$PORT_API/version"; }
mails() { grep -c '^Subject:' "$T/mail" 2>/dev/null || true; }
update() { sh "$HPF_HOME/app/server/auto-update.sh" "${1:-run}" >"$T/out" 2>&1; }
head_() { git -C "$HPF_HOME/app" rev-parse HEAD; }

api_code() { # <version>
  cat >"$T/origin/supabase/functions/api/index.ts" <<TS
import http from "node:http";
http.createServer((q, r) => r.end("$1")).listen($PORT_API, "127.0.0.1");
TS
}
# publish <version>: commits what's in origin and builds its pages. Sets $sha.
publish() {
  git -C "$T/origin" add -A && git -C "$T/origin" commit -q --allow-empty -m "$1"
  sha=$(git -C "$T/origin" rev-parse HEAD); pages "$1" "$sha"; github completed success
}
pages() { # <version> <commit>
  rm -rf "$T/pages"; mkdir "$T/pages"
  echo "$1" >"$T/pages/index.html"; printf '%.12s\n' "$2" >"$T/pages/BUILD"
  (cd "$T/pages" && git init -q -b server-pages && git add -A && git commit -q -m p && git push -q -f "$T/origin" HEAD:server-pages)
}
github() { # <status> <conclusion>: of the Tests workflow; the others passed
  printf '{"workflow_runs":[{"name":"Tests","path":".github/workflows/test.yml","run_number":1,"status":"%s","conclusion":"%s"},
    {"name":"Pages","path":".github/workflows/server-pages.yml","run_number":1,"status":"completed","conclusion":"success"},
    {"name":"MariaDB","path":".github/workflows/mariadb.yml","run_number":1,"status":"completed","conclusion":"success"}]}' "$1" "$2" >"$T/runs.json"
}

# ---- the made-up portal, version 1 installed in the trial ----
mkdir -p "$T/origin/server" "$T/origin/mariadb" "$T/origin/supabase/functions/api" "$HPF_HOME/files" "$HPF_HOME/logs" "$T/site"
cp "$here"/*.sh "$T/origin/server/"
for f in mariadb local_auth local_storage; do echo "export {};" >"$T/origin/supabase/functions/api/$f.ts"; done
echo "one" >"$T/origin/mariadb/schema.sql"; echo "{}" >"$T/origin/mariadb/deno.lock"
printf '#!/bin/sh\ncat >>"%s"\n' "$T/mail" >"$T/sendmail"; chmod 755 "$T/sendmail"
printf "PORT='$PORT_API'\nHPF_FILES_DIR='%s'\nMAIL_FROM='portal@example.test'\nMAIL_SENDMAIL='%s'\n" "$HPF_HOME/files" "$T/sendmail" >"$HPF_HOME/env"
git init -q -b mariadb "$T/origin"
api_code v1; publish v1
git clone -q --branch mariadb "$T/origin" "$HPF_HOME/app"
sh "$here/update-pages.sh" trial >/dev/null
sh "$HPF_HOME/app/server/run-api.sh"
cat >"$T/mock.ts" <<TS
import http from "node:http"; import fs from "node:fs"; import process from "node:process";
http.createServer((_q, r) => r.end(fs.readFileSync(process.env.RUNS))).listen($PORT_GH, "127.0.0.1");
TS
RUNS="$T/runs.json" "$DENO" run --allow-all "$T/mock.ts" & mock=$!
sleep 3
check "version 1 runs" v1 "$(api)"

# ---- installs what passed ----
api_code v2; publish v2
update run; check "off: nothing happens" v1 "$(api)"
sh "$HPF_HOME/app/server/auto-update.sh" on "not-an-email" >/dev/null 2>&1; check "a bad address is refused" 2 "$?"
sh "$HPF_HOME/app/server/auto-update.sh" on staff@example.test >"$T/out" 2>&1
check "on: the new API runs" v2 "$(api)"
check "on: the trial's pages are new" v2 "$(cat "$T/site/trial/index.html")"
check "the site itself isn't touched before the switch" no "$([ -e "$T/site/index.html" ] && echo yes || echo no)"
check "an email says so" 1 "$(mails)"
pid=$(cat "$HPF_HOME/api.pid"); update
check "up to date: the API isn't restarted" "$pid" "$(cat "$HPF_HOME/api.pid")"

# ---- refuses what didn't pass ----
api_code v3; publish v3
github in_progress null; update; check "tests still running: waits" v2 "$(api)"
github completed failure; update; update
check "tests failed: not installed" v2 "$(api)"
check "tests failed: one email, not two" 2 "$(mails)"
echo nonsense >"$T/runs.json"; update; check "GitHub's answer unreadable: waits" v2 "$(api)"
echo "changed" >"$HPF_HOME/app/mariadb/deno.lock" # as the copy tool may
github completed success; update; check "passed when run again: installed" v3 "$(api)"

# ---- by itself, when cron runs run-api.sh at the right minute ----
api_code v3b; publish v3b
sh "$HPF_HOME/app/server/run-api.sh"; sleep 3; check "cron at another minute: no update" v3 "$(api)"
echo 33 >"$T/minute"; sh "$HPF_HOME/app/server/run-api.sh"; echo 07 >"$T/minute"
n=0; while [ "$(cat "$HPF_HOME/installed")" != "$sha" ] && [ "$n" -lt 40 ]; do sleep 1; n=$((n + 1)); done
check "cron at minute 33: updated by itself" v3b "$(api)"

# ---- the database's structure needs a person ----
echo two >"$T/origin/mariadb/schema.sql"; api_code v4; publish v4
update; check "schema change: not installed" v3b "$(api)"
update database-done; check "database-done: installed" v4 "$(api)"

# ---- goes back ----
good=$(head_)
echo 'throw new Error("broken");' >"$T/origin/supabase/functions/api/index.ts"; publish v5
update; check "broken API: the one before is back" v4 "$(api)"
check "broken API: the code is back" "$good" "$(head_)"
check "broken API: the pages stayed" v4 "$(cat "$T/site/trial/index.html")"
pid=$(cat "$HPF_HOME/api.pid"); update
check "broken API: not tried again" "$pid" "$(cat "$HPF_HOME/api.pid")"
api_code v6; publish v6; pages v6 000000000000
update; check "other pages than the checked ones: API back" v4 "$(api)"
check "other pages than the checked ones: pages stayed" v4 "$(cat "$T/site/trial/index.html")"
pages v6 "$sha"; update now; check "now: tried again and installed" v6 "$(api)"

# ---- after the switch: the site itself too; a failure there puts both back ----
sh "$HPF_HOME/app/server/update-pages.sh" live >/dev/null
api_code v7; publish v7; update
check "after the switch: the site" v7 "$(cat "$T/site/index.html")"
check "after the switch: the trial" v7 "$(cat "$T/site/trial/index.html")"
api_code v8
sed 's/^echo "pages .*/[ "${1:-}" = trial ] || exit 1/' "$here/update-pages.sh" >"$T/origin/server/update-pages.sh"; publish v8; update
check "half-done pages: the API is back" v7 "$(api)"
check "half-done pages: the site is back" v7 "$(cat "$T/site/index.html")"
check "half-done pages: the trial is back" v7 "$(cat "$T/site/trial/index.html")"
cp "$here/update-pages.sh" "$T/origin/server/"; api_code v9; publish v9; update
check "the next good version installs" v9 "$(api)"

# ---- leaves things alone ----
echo "# by hand" >>"$HPF_HOME/app/server/jobs.sh"; api_code v10; publish v10; update
check "code changed by hand on the server: not overwritten" v9 "$(api)"
git -C "$HPF_HOME/app" checkout -q -- server/jobs.sh
if [ -z "${FAKE_FLOCK:-}" ]; then
  ( exec 8>"$HPF_HOME/update.lock"; flock 8; update ); check "a copy or switch is running: waits" v9 "$(api)"
fi
: >"$HPF_HOME/updating"; kill "$(cat "$HPF_HOME/api.pid")"; sleep 1; sh "$HPF_HOME/app/server/run-api.sh"; sleep 2
check "cron leaves the API alone during an update" "" "$(api)"
rm "$HPF_HOME/updating"; rm -f "$HPF_HOME/auto-update.on"; sh "$HPF_HOME/app/server/run-api.sh"; sleep 3
check "and starts it again otherwise" v9 "$(api)"
: >"$HPF_HOME/auto-update.on"
git -C "$T/origin" reset -q --hard HEAD~3; api_code v11; publish v11; update
check "rewritten history: not installed" v9 "$(api)"

echo; [ "$fails" = 0 ] && echo "All passed." || { echo "$fails failed. The log:"; cat "$HPF_HOME/logs/update.log"; exit 1; }
