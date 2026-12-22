#!/bin/sh
# Every night (crontab.txt): the whole database, dumped and checked, kept as
#   $HPF_FILES_DIR/backups/daily/hpf-db-YYYY-MM-DD.tar.gz    35 days
#   $HPF_FILES_DIR/backups/monthly/hpf-db-YYYY-MM-01.tar.gz  the 1st of each month, 12 months
# — the names the operations page reads. On the 1st, the uploaded files too
# (files-YYYY-MM-01.tar.gz). Copy them off this server as well (docs/MARIADB-MIGRATION.md).
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
. "$HPF/env"
day=$(date -u +%F)
out="$HPF_FILES_DIR/backups"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out/daily" "$out/monthly" "$HPF/logs"
# mysql.cnf ([client] user=, password=, host=127.0.0.1; chmod 600) keeps the password off the command line.
db=$(printf '%s' "$MARIADB_URL" | sed -E 's|.*/([^/?]+).*|\1|')
mariadb-dump --defaults-extra-file="$HPF/mysql.cnf" --single-transaction --routines --triggers --events \
  --hex-blob --default-character-set=utf8mb4 "$db" >"$work/hpf-db.sql"
# A dump that didn't finish isn't a backup.
tail -n 1 "$work/hpf-db.sql" | grep -q '^-- Dump completed' || { echo "$day backup: dump incomplete" >>"$HPF/logs/backup.log"; exit 1; }
tar -czf "$work/hpf-db-$day.tar.gz" -C "$work" hpf-db.sql
gzip -t "$work/hpf-db-$day.tar.gz"
mv "$work/hpf-db-$day.tar.gz" "$out/daily/"
if [ "$(date -u +%d)" = "01" ]; then
  cp "$out/daily/hpf-db-$day.tar.gz" "$out/monthly/"
  tar -czf "$out/monthly/files-$day.tar.gz" -C "$HPF_FILES_DIR" --exclude=./backups .
fi
find "$out/daily" -name 'hpf-db-*.tar.gz' -mtime +35 -delete
find "$out/monthly" -name '*.tar.gz' -mtime +370 -delete
echo "$(date -u +%FT%TZ) backup ok: hpf-db-$day.tar.gz" >>"$HPF/logs/backup.log"
