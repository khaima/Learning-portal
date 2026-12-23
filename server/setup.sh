#!/bin/sh
# Sets up the portal on HPF Kenya's server — once, in the DirectAdmin
# terminal:   sh setup.sh     (safe to run again: it keeps what's there)
#
# First create an empty database and its user in DirectAdmin →
# MySQL Management. This script asks for those (the password is not shown
# as you type), makes the other secrets itself, and keeps them only in
# ~/hpf/env and ~/hpf/mysql.cnf, readable by this account alone.
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
DENO="${DENO:-$HOME/bin/deno}"
SITE="${HPF_SITE:-$HOME/domains/humanpracticekenya.org/public_html}"
REPO="${HPF_REPO:-https://github.com/khaima/Learning-portal.git}"
DENO_VERSION=2.9.10
say() { printf '\n== %s\n' "$*"; }
ask() { printf '%s ' "$1" >&2; read -r v; printf '%s' "$v"; }
# A value for ~/hpf/env, single-quoted so the shell reads it back exactly.
sq() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }
secret() { printf '%s ' "$1" >&2; stty -echo 2>/dev/null || true; read -r v; stty echo 2>/dev/null || true; printf '\n' >&2; printf '%s' "$v"; }

say "Checking the tools"
for t in git curl openssl tar gzip unzip; do command -v "$t" >/dev/null || { echo "missing: $t (ask the hosting company to add it)"; exit 1; }; done
if [ ! -x "$DENO" ]; then
  echo "Installing Deno $DENO_VERSION (the API's runtime) in ~/bin"
  mkdir -p "$(dirname "$DENO")"
  tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/deno.zip" "https://github.com/denoland/deno/releases/download/v$DENO_VERSION/deno-x86_64-unknown-linux-gnu.zip"
  unzip -q "$tmp/deno.zip" -d "$tmp" && mv "$tmp/deno" "$DENO" && chmod 755 "$DENO"
  rm -rf "$tmp"
fi
SQL=$(command -v mariadb || command -v mysql) || { echo "missing: mariadb client"; exit 1; }
command -v mariadb-dump >/dev/null || command -v mysqldump >/dev/null || { echo "missing: mariadb-dump"; exit 1; }
"$DENO" --version | head -1

say "Folders and the code (branch mariadb)"
umask 077
mkdir -p "$HPF/files" "$HPF/logs"
chmod 700 "$HPF"
if [ -d "$HPF/app/.git" ]; then git -C "$HPF/app" pull -q --ff-only; else git clone -q --depth 1 --branch mariadb "$REPO" "$HPF/app"; fi
git -C "$HPF/app" log -1 --format='code: %h %s'

if [ ! -f "$HPF/env" ]; then
  say "The database (DirectAdmin → MySQL Management)"
  DB=$(ask "Database name (e.g. admin_hpf):")
  DBUSER=$(ask "Database user (e.g. admin_hpf):")
  DBPASS=$(secret "Database password (not shown):")
  CNFPASS=$(printf '%s' "$DBPASS" | sed 's/\\/\\\\/g; s/"/\\"/g')
  printf '[client]\nuser=%s\npassword="%s"\nhost=127.0.0.1\n' "$DBUSER" "$CNFPASS" >"$HPF/mysql.cnf"
  chmod 600 "$HPF/mysql.cnf"
  "$SQL" --defaults-extra-file="$HPF/mysql.cnf" -e "SELECT 1" "$DB" >/dev/null || { echo "Couldn't sign in to that database — check the name, user and password."; rm -f "$HPF/mysql.cnf"; exit 1; }
  echo "database: reachable"
  ENC=$(printf '%s' "$DBPASS" | "$DENO" eval 'const t = new TextDecoder().decode(await new Response(Deno.stdin.readable).arrayBuffer()); console.log(encodeURIComponent(t))')

  say "Email for invitations and \"set a new password\" (Enter to skip for now)"
  MP=$(ask "Mail provider (resend or brevo):")
  MK=""; MF=""
  if [ -n "$MP" ]; then MK=$(secret "Mail provider API key (not shown):"); MF=$(ask "Send from (an address on the provider's verified domain):"); fi

  say "Making the portal's own secrets"
  KEY=$("$DENO" run "$HPF/app/supabase/functions/api/local_auth.ts" --new-key)
  cat >"$HPF/env" <<ENV
SUPABASE_URL='https://www.humanpracticekenya.org/hpf'
PORTAL_URLS='https://www.humanpracticekenya.org/trial/,https://www.humanpracticekenya.org/,https://humanpracticekenya.org/'
MARIADB_URL=$(sq "mysql://$DBUSER:$ENC@127.0.0.1:3306/$DB")
HPF_AUTH_SIGNING_KEY=$(sq "$KEY")
HPF_SECRETS_KEY=$(sq "$(openssl rand -base64 32)")
NOTIFY_CRON_SECRET=$(sq "$(openssl rand -hex 32)")
HPF_FILES_DIR=$(sq "$HPF/files")
HPF_ENVIRONMENT='hpk-server'
MAIL_PROVIDER=$(sq "$MP")
MAIL_API_KEY=$(sq "$MK")
MAIL_FROM=$(sq "$MF")
MAIL_FROM_NAME='HPF Digital Learning Portal'
HPF_SERVER='1'
PORT='8787'
ENV
  chmod 600 "$HPF/env"
  echo "settings: written to ~/hpf/env (only this account can read it)"
else
  echo "settings: ~/hpf/env is already there — kept as it is"
fi

say "Can this database account create triggers? (the change history needs them)"
"$SQL" --defaults-extra-file="$HPF/mysql.cnf" -N -e "SHOW VARIABLES WHERE Variable_name IN ('log_bin','log_bin_trust_function_creators','version')" | sed 's/^/  /'

say "Fetching the API's libraries (once)"
# The MariaDB driver, sign-in and files are loaded only on the server
# (index.ts imports them by variable), so name them; then load the driver
# once, which also fetches what npm packages need at run time (@types/node).
cd "$HPF/app/supabase/functions/api" && "$DENO" cache --quiet index.ts mariadb.ts local_auth.ts local_storage.ts
"$DENO" eval --quiet "await import('npm:mysql2@3/promise'); await import('npm:bcryptjs@3')" >/dev/null
cd "$HPF/app/mariadb" && "$DENO" cache --quiet copy.ts copy-files.ts
echo "libraries: cached"

say "Apache: $SITE/hpf/.htaccess passes the API's addresses to it"
mkdir -p "$SITE/hpf"
cp "$HPF/app/server/htaccess.txt" "$SITE/hpf/.htaccess"
chmod 644 "$SITE/hpf/.htaccess"
chmod 755 "$SITE/hpf"
echo "pass-through: in place"

say "The trial pages: $SITE/trial"
sh "$HPF/app/server/update-pages.sh" trial

say "Next"
echo "1. Copy the data:   sh ~/hpf/app/server/copy.sh"
echo "2. Add the cron lines in ~/hpf/app/server/crontab.txt (DirectAdmin → Cron Jobs)."
echo "3. Open https://www.humanpracticekenya.org/trial/ and sign in as usual."
