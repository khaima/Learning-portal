#!/bin/sh
# Keeps the portal on this server up to date by itself: installs the newest
# version of the mariadb branch once GitHub's tests have passed on it.
#
#   auto-update.sh on [email]      switch it on (and look for an update now);
#                                  the address is told what was installed or went wrong
#   auto-update.sh off             switch it off
#   auto-update.sh status          what's installed, and the latest log lines
#   auto-update.sh now             look now, and try again a version that failed
#   auto-update.sh database-done   install a version that changes the database's
#                                  structure, AFTER that change was made by hand
#
# run-api.sh (cron, every minute) starts `auto-update.sh run` four times an
# hour while ~/hpf/auto-update.on exists. A version is installed only if:
#   - it follows on from the one here (never an older or rewritten one),
#   - its tests, and its build of the pages, all passed on GitHub,
#   - it doesn't change mariadb/schema.sql: that needs a person.
# The API restarts (a few seconds), then the pages change. If the new API
# doesn't answer, or the pages can't be put in place, the version before
# comes back and that version isn't tried again. Log: ~/hpf/logs/update.log.
set -u
umask 077
HPF="${HPF_HOME:-$HOME/hpf}"
APP="$HPF/app"
DENO="${DENO:-$HOME/bin/deno}"
SITE="${HPF_SITE:-$HOME/domains/humanpracticekenya.org/public_html}"
GITHUB_API="${HPF_GITHUB_API:-https://api.github.com/repos/khaima/Learning-portal}"
ON="$HPF/auto-update.on"

log() { echo "$(date -u +%FT%TZ) $*" | tee -a "$HPF/logs/update.log"; }

# tell <subject> <text>: the log, and an email if an address was given.
tell() {
  log "$1 — $2"
  to=$(cat "$ON" 2>/dev/null || true)
  [ -n "$to" ] && [ -n "${MAIL_FROM:-}" ] || return 0
  printf 'From: %s\nTo: %s\nSubject: HPF portal: %s\nContent-Type: text/plain; charset=utf-8\n\n%s\n' \
    "$MAIL_FROM" "$to" "$1" "$2" | "${MAIL_SENDMAIL:-/usr/sbin/sendmail}" -i -f "$MAIL_FROM" "$to" 2>/dev/null \
    || log "(the email about this couldn't be sent)"
}
# The same, once for each version and reason (this runs four times an hour).
tell_once() {
  [ "$(cat "$HPF/update-told" 2>/dev/null)" = "$new $1" ] && return 0
  echo "$new $1" >"$HPF/update-told"
  tell "$1" "$2"
}

# GitHub's verdict on version $new: "ok", "wait" or "failed: <workflows>".
verdict() {
  need=".github/workflows/test.yml .github/workflows/server-pages.yml"
  # mariadb.yml runs only when these change (its own `paths`).
  git -C "$APP" diff --quiet "$new^" "$new" -- mariadb supabase/functions/api server .github/workflows/mariadb.yml 2>/dev/null \
    || need="$need .github/workflows/mariadb.yml"
  curl -fsS -m 30 "$GITHUB_API/actions/runs?head_sha=$new&branch=mariadb&event=push&per_page=50" 2>/dev/null | HPF_NEED="$need" "$DENO" eval '
    import process from "node:process";
    let text = ""; for await (const part of process.stdin) text += part;
    let runs; try { runs = JSON.parse(text).workflow_runs; } catch { /* no answer */ }
    if (!Array.isArray(runs)) { console.log("wait"); process.exit(0); }
    const latest = new Map();
    for (const r of runs) if ((latest.get(r.path)?.run_number ?? -1) < r.run_number) latest.set(r.path, r);
    const need = process.env.HPF_NEED.split(" ");
    const bad = [...latest.values()].filter((r) => r.status === "completed" && r.conclusion !== "success");
    const waiting = need.some((p) => !latest.has(p)) || [...latest.values()].some((r) => r.status !== "completed");
    console.log(bad.length ? "failed: " + bad.map((r) => r.name).join(", ") : waiting ? "wait" : "ok");
  ' 2>/dev/null || echo wait
}

answers() { curl -fsS -m 5 "http://127.0.0.1:${PORT:-8787}$1" >/dev/null 2>&1; }

# Stops the API, starts the code now in app/, and waits until it answers.
restart_api() {
  pid=$(cat "$HPF/api.pid" 2>/dev/null || true)
  if [ -n "$pid" ]; then
    kill "$pid" 2>/dev/null || true
    n=0
    while kill -0 "$pid" 2>/dev/null && [ "$n" -lt 10 ]; do sleep 1; n=$((n + 1)); done
    kill -9 "$pid" 2>/dev/null || true
  fi
  # 8>&-: the API mustn't hold this script's lock for as long as it runs.
  HPF_UPDATING=1 sh "$APP/server/run-api.sh" 8>&- || return 1
  n=0
  while [ "$n" -lt "${HPF_START_WAIT:-30}" ]; do
    sleep 1; n=$((n + 1))
    if answers /functions/v1/api/health && answers /auth/v1/settings; then
      # The one just started, not an older one still holding the port.
      started=$(cat "$HPF/api.pid" 2>/dev/null || true)
      [ -n "$started" ] && [ "$started" != "$pid" ] && kill -0 "$started" 2>/dev/null && return 0
    fi
  done
  return 1
}

folder() { if [ "$1" = live ]; then echo "$SITE"; else echo "$SITE/trial"; fi; }
build() { cat "$(folder "$1")/BUILD" 2>/dev/null || true; }

install() {
  git -C "$APP" merge -q --ff-only "$new" || { why="the code couldn't be updated"; return 1; }
  # run-api.sh starts the API with --cached-only: fetch new libraries first.
  ( cd "$APP/supabase/functions/api" \
    && "$DENO" cache --quiet index.ts mariadb.ts local_auth.ts local_storage.ts \
    && "$DENO" eval --quiet "await import('npm:mysql2@3/promise'); await import('npm:bcryptjs@3')" ) >/dev/null 2>&1 \
    || { why="its libraries couldn't be fetched"; return 1; }
  restarted=1
  restart_api || { why="the new API didn't answer"; return 1; }
  for t in $targets; do
    changed="$changed $t"
    HPF_PAGES_EXPECT="$short" HPF_PAGES_BACKUP="$HPF/updates/pages-$t.tar.gz" \
      sh "$APP/server/update-pages.sh" "$t" >>"$HPF/logs/update.log" 2>&1 || { why="the pages ($t) couldn't be put in place"; return 1; }
    [ "$(build "$t")" = "$short" ] || { why="the pages ($t) aren't the expected ones"; return 1; }
  done
}

go_back() {
  ok=1
  git -C "$APP" reset -q --hard "$old" || ok=0
  if [ -n "$restarted" ]; then restart_api || ok=0; fi
  for t in $changed; do
    [ -f "$HPF/updates/pages-$t.tar.gz" ] || continue
    tar -xzf "$HPF/updates/pages-$t.tar.gz" -C "$(folder "$t")" || ok=0
  done
  [ "$ok" = 1 ]
}

run() {
  exec 8>"$HPF/update.lock"
  flock -n 8 || { echo "Another update, copy or switch is running."; return 0; }
  git -C "$APP" fetch -q origin mariadb || { log "GitHub couldn't be reached"; return 0; }
  new=$(git -C "$APP" rev-parse FETCH_HEAD) || return 1
  old=$(git -C "$APP" rev-parse HEAD) || return 1
  short=$(printf '%.12s' "$new")
  # Where the portal's pages are: the trial, the site itself after the switch, or both.
  targets=""
  for t in trial live; do [ -n "$(build "$t")" ] && targets="$targets $t"; done

  current=1
  [ "$(cat "$HPF/installed" 2>/dev/null)" = "$new" ] && [ "$old" = "$new" ] || current=""
  for t in $targets; do [ "$(build "$t")" = "$short" ] || current=""; done
  [ -n "$current" ] && { echo "Up to date: $short"; return 0; }
  [ "$(cat "$HPF/update-failed" 2>/dev/null)" = "$new" ] && { echo "$short failed here before; waiting for a newer version (or: auto-update.sh now)."; return 0; }

  if ! git -C "$APP" merge-base --is-ancestor "$old" "$new"; then
    tell_once "update needs a person" "Version $short doesn't follow on from the one on the server. Nothing was changed."; return 0
  fi
  # Deno may rewrite this one while copying data: not a change by hand.
  git -C "$APP" checkout -q -- mariadb/deno.lock 2>/dev/null || true
  if [ -n "$(git -C "$APP" status --porcelain --untracked-files=no)" ]; then
    tell_once "update needs a person" "Files in ~/hpf/app were changed by hand on the server. Nothing was changed."; return 0
  fi
  if [ -z "$database_done" ] && ! git -C "$APP" diff --quiet "$old" "$new" -- mariadb/schema.sql; then
    tell_once "update needs a person" "Version $short changes the database's structure. Make that change first, then run: sh ~/hpf/app/server/auto-update.sh database-done. Nothing was changed."; return 0
  fi
  v=$(verdict)
  case "$v" in
    ok) ;;
    failed*) tell_once "update not installed" "Version $short didn't pass on GitHub ($v). Nothing was changed."; return 0 ;;
    *) echo "$short: GitHub hasn't finished testing it, or couldn't be asked. Nothing changed."; return 0 ;;
  esac

  mkdir -p "$HPF/updates"
  rm -f "$HPF/updates"/pages-*.tar.gz
  : >"$HPF/updating" # run-api.sh leaves the API alone meanwhile
  restarted=""; changed=""; why=""
  log "installing $short (from $(printf '%.12s' "$old"))"
  if install; then
    echo "$new" >"$HPF/installed"
    rm -f "$HPF/updating" "$HPF/update-failed" "$HPF/update-told"
    tell "updated to $short" "$(git -C "$APP" log -1 --format=%s "$new")"
    return 0
  fi
  echo "$new" >"$HPF/update-failed"
  if go_back; then r="The version before is back and answering."; else r="GOING BACK DIDN'T FULLY WORK — please check the portal now."; fi
  rm -f "$HPF/updating"
  tell "update failed" "Version $short: $why. $r"
  return 1
}

main() {
  [ -f "$HPF/env" ] && [ -d "$APP/.git" ] || { echo "Run setup.sh first."; exit 1; }
  command -v flock >/dev/null || { echo "missing: flock"; exit 1; }
  mkdir -p "$HPF/logs"
  . "$HPF/env"
  database_done=""
  case "${1:-}" in
    on)
      case "${2:-}" in
        "") ;;
        -* | *[!A-Za-z0-9@._+-]*) echo "That isn't an email address."; exit 2 ;;
        *@*.*) ;;
        *) echo "That isn't an email address."; exit 2 ;;
      esac
      printf '%s' "${2:-}" >"$ON"
      echo "Automatic updates are ON."; run ;;
    off) rm -f "$ON"; echo "Automatic updates are OFF." ;;
    status)
      if [ -f "$ON" ]; then echo "Automatic updates: ON"; else echo "Automatic updates: OFF"; fi
      echo "Code:  $(git -C "$APP" log -1 --format='%h %s')"
      for t in trial live; do echo "Pages ($t): $(build "$t")"; done
      tail -n 10 "$HPF/logs/update.log" 2>/dev/null || true ;;
    now) rm -f "$HPF/update-failed" "$HPF/update-told"; run ;;
    database-done) database_done=1; rm -f "$HPF/update-failed" "$HPF/update-told"; run ;;
    run) [ -f "$ON" ] || exit 0; run ;;
    *) echo "usage: auto-update.sh on [email] | off | status | now | database-done" >&2; exit 2 ;;
  esac
}
main "$@"
