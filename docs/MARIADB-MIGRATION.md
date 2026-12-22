# Moving the portal to HPF Kenya's own server (MariaDB)

Status: **proposal, waiting for approval** (22 December 2026). Nothing in
the live portal changes until a phase below is approved and its tests pass.

## Why

HPF Kenya's DirectAdmin server (humanpracticekenya.org) offers MariaDB and
PHP, not PostgreSQL. To run the portal there, its data has to live in
MariaDB, and its server side has to run on what the server can run.

## What the portal is today

| Part | Today | Size |
|---|---|---|
| Pages | Static site (Vite), GitHub Pages / Vercel | 25,500 lines of JavaScript |
| API | One Supabase Edge Function (Deno, Hono) | 222 routes, 19,100 lines; 8,200 lines of tests |
| Database | Supabase PostgreSQL | 49 tables, 43 migrations; 10 triggers (change history, undo), row-level security on 51 tables, 11 PL/pgSQL functions, `jsonb`, arrays, `timestamptz`, `on conflict` upserts |
| Sign-in | Supabase Auth (staff email + password, reset emails); learner username + PIN in the API | 16 front-end files touch it |
| Files | Supabase Storage (library, M&E evidence) | 12 calls |
| Scheduled jobs | `pg_cron`: Kobo sync, notifications; GitHub Actions: nightly backup, uptime | 4 jobs |

## Step 0 — what the server can run (one session, nothing installed)

Read-only checks in the DirectAdmin terminal decide the route:

```sh
php -v
php -r 'echo ini_get("memory_limit"), " ", ini_get("max_execution_time"), "\n";'
php -m | grep -iE 'pdo_mysql|mysqli|openssl|curl|mbstring|json|sodium|zip'
mysql --version
uname -m; ulimit -a | head -5
crontab -l 2>/dev/null | head -3; echo "cron: $?"
which node deno 2>/dev/null; ls ~ ; df -h ~ | tail -1
```

- **If the account can run its own programs** (a long-running process, or
  a cron-started one) the existing API can keep its code: Deno is one
  binary in the home folder, behind the web server. Only the database layer
  changes (Postgres → MariaDB) — **route A**, weeks shorter.
- **If only PHP runs** (typical shared hosting) the API is rewritten in
  PHP with the same routes and answers — **route B**.

## The phases

Each phase is its own release on a `mariadb` branch, tested in GitHub
Actions against a real MariaDB, and changes nothing live.

1. **Schema and data copy.** The 49 tables in MariaDB 10.6+ (`jsonb` →
   `JSON`, arrays → JSON arrays, `timestamptz` → `DATETIME(3)` in UTC,
   `uuid` → `CHAR(36)`, row-level security → enforced in the API, which
   already checks every request). A copy script reads Supabase and writes
   MariaDB, then compares every table's count and a checksum; it can be
   rerun up to the switch. The change-history triggers are rewritten for
   MariaDB.
2. **Core.** Route A: the API's database calls go through one adapter for
   MariaDB. Route B: PHP 8.1+ router, the same permissions
   (`permissions.ts`), scopes (`scope.ts`) and JSON shapes.
3. **The routes, area by area** — accounts, schools, learners, classes,
   assignments, attendance, library, forms, field visits, Kobo, M&E,
   dashboards, Airtable, reports. The current API tests become contract
   tests run against the new API, so each answer is checked against
   today's.
4. **Sign-in, files, jobs, email.** Sign-in issued by the portal itself
   (staff passwords re-hashed on first sign-in if Supabase's hashes can be
   exported, otherwise a reset link to everyone); files in a folder outside
   `public_html`, served only through the API; cron jobs for Kobo sync,
   notifications and the nightly backup (`mysqldump`, kept off the server
   too); the host's mail or an SMTP provider.
5. **Trial and switch.** A full copy on the server at a test address,
   checked side by side with the live portal; then a planned switch on a
   quiet day (copy the data again, point the pages at the new API). Supabase
   stays, read-only, for four weeks as the way back.

## Risks

- **Limits of shared hosting.** Memory (often 128–256 MB) and run time
  (often 30 s) per request; the dashboards read whole tables to compute
  their figures, and may need to be computed ahead (cron) instead.
- **Passwords.** If the hashes can't come across, every staff member sets
  a new password once.
- **Security and backups become HPF's.** Updates, TLS, backups kept
  elsewhere, and watching uptime.
- **Size.** Route B is several weeks of work; route A much less.

## What's needed from HPF

- Step 0's output (pasted, nothing secret in it).
- The server's hostname, and its FTP or SSH login added as GitHub secrets
  (`HPK_FTP_HOST`, `HPK_FTP_USER`, `HPK_FTP_PASSWORD`) — never in chat.
- A MariaDB database and user created in DirectAdmin for a test copy.
- A date for the switch, once phase 5's trial has passed.
