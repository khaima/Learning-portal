# The portal on HPF Kenya's own server

What runs where (docs/MARIADB-MIGRATION.md, phases 4–5):

| Piece | On Supabase | Here |
|---|---|---|
| API | Edge Function `api` | `deno run … index.ts` with `HPF_SERVER=1`, kept running by `run-api.sh` |
| Database | PostgreSQL | MariaDB (`MARIADB_URL`), schema in `mariadb/schema.sql` |
| Staff sign-in | Supabase Auth | the API (`local_auth.ts`), same addresses: `/auth/v1/…` |
| Files | Supabase Storage | `HPF_FILES_DIR`, outside `public_html` (`local_storage.ts`): `/storage/v1/…` |
| Hourly jobs | pg_cron | `jobs.sh` from cron |
| Nightly backup | GitHub Actions → Storage | `backup.sh` from cron |
| Email | Supabase Auth's mail + the API's | the API, through the same mail provider (`MAIL_*`) |

Files here:

- `env.example` — the settings, to copy to `~/hpf/env` (chmod 600).
- `run-api.sh` — starts the API if it isn't answering; cron, every minute.
- `jobs.sh` — the two hourly jobs.
- `backup.sh` — the nightly database backup (and monthly files).
- `crontab.txt` — the cron lines.
- `htaccess.txt` — `public_html/hpf/.htaccess`, the pass-through from Apache.

Nothing here needs root. Secrets live only in `~/hpf/env` and `~/hpf/mysql.cnf`.
