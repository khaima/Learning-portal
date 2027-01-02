# The portal on HPF Kenya's own server

What runs where (docs/MARIADB-MIGRATION.md, phases 4–5):

| Piece | On Supabase | Here |
|---|---|---|
| Pages | GitHub Pages | `public_html/trial` (later `public_html`), built for the server (`server-pages` branch) |
| API | Edge Function `api` | `deno run … index.ts` with `HPF_SERVER=1`, kept running by `run-api.sh` |
| Database | PostgreSQL | MariaDB (`MARIADB_URL`), schema in `mariadb/schema.sql` |
| Staff sign-in | Supabase Auth | the API (`local_auth.ts`), same addresses: `/hpf/auth/v1/…` |
| Files | Supabase Storage | `~/hpf/files`, outside `public_html` (`local_storage.ts`): `/hpf/storage/v1/…` |
| Hourly jobs | pg_cron | `jobs.sh` from cron |
| Nightly backup | GitHub Actions → Storage | `backup.sh` from cron |
| Email | Supabase Auth's mail + the API's | the API, through the mail provider (`MAIL_*`) |

## The trial, step by step (DirectAdmin)

Nothing here changes the live portal: it keeps running on Supabase, and
the trial is a copy at **https://www.humanpracticekenya.org/trial/**.

1. **Database.** DirectAdmin → *MySQL Management* → *Create new database*.
   Note the database name, user and password (keep the password to
   yourself; it's typed only into the terminal in step 2).
2. **Setup.** DirectAdmin → *Terminal* (or SSH), then:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/khaima/Learning-portal/mariadb/server/setup.sh -o setup.sh
   less setup.sh     # read it first; q to leave
   sh setup.sh
   ```

   It installs Deno in `~/bin`, fetches the code into `~/hpf/app`, asks
   for the database details and (optionally) the mail provider's key,
   makes the portal's own secrets, writes them to `~/hpf/env` (only your
   account can read it), sets up `public_html/hpf` (the API's address)
   and puts the trial pages in `public_html/trial`.
3. **Copy the data.** Make a Supabase access token (supabase.com →
   *Account* → *Access tokens*), then `sh ~/hpf/app/server/copy.sh` and
   paste it when asked (it isn't shown). It copies every table, with the
   staff password hashes, compares every row, copies the library files
   and signatures, and starts the API. **Delete the token in Supabase
   afterwards.**
4. **Cron.** DirectAdmin → *Advanced Features* → *Cron Jobs*: add the
   four lines in `crontab.txt`.
5. **Try it.** Open https://www.humanpracticekenya.org/trial/ and sign in
   with your usual email and password. Anything done in the trial stays
   in the trial — the live portal never sees it.

Running `copy.sh` again replaces the trial's data with a fresh copy (sign-ins
on the trial end). `sh ~/hpf/app/server/update-pages.sh` fetches newer pages;
`git -C ~/hpf/app pull` then `kill $(cat ~/hpf/api.pid)` newer API code
(cron starts it again within a minute).

## Automatic updates

`sh ~/hpf/app/server/auto-update.sh on you@example.org` switches them on (`off`,
`status` and `now` do what they say). Four times an hour the server looks at
the `mariadb` branch and installs a new version once its tests and its pages
build have passed on GitHub: the API first, then the pages (the trial, and the
site itself after the switch). If the new API doesn't answer, the version
before comes back. The address gets an email for each update and each problem.

A version that changes `mariadb/schema.sql` is never installed by itself: make
the change to the database first, then `auto-update.sh database-done`.

Whoever can push to the `mariadb` branch can now change this server: keep
two-step sign-in on for every GitHub account with write access.

## Files here

- `setup.sh` — the one-time setup above (safe to run again).
- `copy.sh` — copies the data and files from Supabase (only reads Supabase).
- `update-pages.sh` — puts the newest server pages in `trial` (or, at the switch, `live`).
- `auto-update.sh` — the automatic updates above; `auto-update_test.sh` tests it.
- `set-airtable.sh` — asks for a read-only Airtable token, checks it and connects the portal here to Airtable.
- `run-api.sh` — starts the API if it isn't answering; cron, every minute.
- `jobs.sh` — the two hourly jobs. `backup.sh` — the nightly backup.
- `crontab.txt` — the cron lines. `htaccess.txt` — `public_html/hpf/.htaccess`.
  `pages-htaccess.txt` — the pages' `.htaccess`. `env.example` — what `~/hpf/env` holds.

Nothing here needs root. Secrets live only in `~/hpf/env` and `~/hpf/mysql.cnf`.
Logs: `~/hpf/logs`.
