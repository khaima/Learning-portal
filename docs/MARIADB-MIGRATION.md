# Moving the portal to HPF Kenya's own server (MariaDB)

Status (22 December 2026): **phases 1–4 built** on the `mariadb` branch — the MariaDB schema and
copy tool ([mariadb/](../mariadb/README.md)), the API on MariaDB with all its tests run there too,
and sign-in, files, jobs, backups and email on the server itself ([server/](../server/README.md)).
Next: phase 5, the trial on the server.
Nothing in the live portal has changed.

## Why

HPF Kenya's DirectAdmin server (humanpracticekenya.org) offers MariaDB and
PHP, not PostgreSQL. To run the portal there, its data has to live in
MariaDB, and its server side has to run on what the server can run.

## What the portal is today

| Part | Today | Size |
|---|---|---|
| Pages | Static site (Vite), GitHub Pages / Vercel | 25,500 lines of JavaScript |
| API | One Supabase Edge Function (Deno, Hono) | 222 routes, 19,100 lines; 8,200 lines of tests |
| Database | Supabase PostgreSQL | 65 tables, about 8,600 rows, 43 migrations; 10 triggers (change history, undo), row-level security on 51 tables, 11 PL/pgSQL functions, `jsonb`, arrays, `timestamptz`, `on conflict` upserts |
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

### Results (22 December 2026)

| Check | Result |
|---|---|
| Machine | AlmaLinux 9.9, x86_64, 4 CPUs, 5.9 GB memory, 90 GB free disk |
| Panel | DirectAdmin at `server-23-81-38-103.da.direct` (valid certificate; the IP address isn't) |
| Web server | Apache 2.4.72 |
| MariaDB | 10.11.20 |
| PHP | 8.3.38 with pdo_mysql, mysqli, openssl, curl, mbstring, sodium, zip; 128 MB, no time limit on the command line |
| Account | `admin` (DirectAdmin administrator), **no sudo**; cron allowed; no process limits |
| Internet from the server | Reaches dl.deno.land |
| Docker, Node, Deno | None installed |

A server of HPF's own, without root for this account. Route A looks
possible: Deno needs no installing (one file in `~/bin`) and cron can
restart it. What's left to know is whether Apache can pass `/api/` to it.

### Step 0b — can the API run there (route A)?

In the DirectAdmin terminal (puts Deno in `~/bin`, runs a test server on the
machine only, then stops it):

```sh
mkdir -p ~/bin && cd ~/bin
V=$(curl -fsSL https://dl.deno.land/release-latest.txt)
curl -fsSLO "https://dl.deno.land/release/$V/deno-x86_64-unknown-linux-gnu.zip"
unzip -o deno-x86_64-unknown-linux-gnu.zip && rm deno-x86_64-unknown-linux-gnu.zip
./deno --version | head -1
nohup ./deno eval 'Deno.serve({hostname: "127.0.0.1", port: 8787}, () => new Response("deno ok"))' >/dev/null 2>&1 &
sleep 3; curl -s http://127.0.0.1:8787; echo; kill %1
/usr/sbin/httpd -M 2>/dev/null | grep -E "proxy_module|proxy_http|rewrite" || echo "modules: can't list"
```

Then in DirectAdmin (Admin level): **Custom HTTPD Configurations** — if it
opens for humanpracticekenya.org, Apache can forward `/api/` to Deno there
(`ProxyPass /api/ http://127.0.0.1:8787/`), no root needed.

**Result (22 December 2026): route A works.** Deno 2.9.10 runs from
`~/bin`, and a two-line `.htaccess` (`RewriteEngine On` and
`RewriteRule ^(.*)$ http://127.0.0.1:8787/$1 [P,L]`) in a folder of
`public_html` made Apache pass requests to it and back (status 200). No root,
no PHP rewrite. The site redirects `humanpracticekenya.org` to
`www.humanpracticekenya.org`; the API already accepts both. The API keeps
its code; phase 2 swaps its database layer for MariaDB.

## The phases

Each phase is its own release on a `mariadb` branch, tested in GitHub
Actions against a real MariaDB, and changes nothing live.

1. **Schema and data copy — built.** The 65 tables in MariaDB 10.11 (`jsonb` →
   `JSON`, arrays → JSON arrays, `timestamptz` → `DATETIME(6)` in UTC,
   `uuid` → `UUID`, row-level security → enforced in the API, which
   already checks every request). The change-history triggers and guards
   are rewritten for MariaDB and tested. A copy tool reads Supabase, writes
   MariaDB, then compares every row and column; it can be rerun up to the
   switch. Its first run against the live data is started by hand (GitHub →
   Actions → MariaDB → Run workflow, "copy" ticked).
2. **Core — built.** `supabase/functions/api/mariadb.ts` is a client with
   the Supabase client's interface (`from(...)` with select, insert,
   update, upsert, delete, the filters, order, range, single, counts,
   embeds; `rpc`), answering in PostgREST's shapes and PostgreSQL's error
   codes, so the API's 631 database calls stay as they are. With
   `MARIADB_URL` set the API uses it; otherwise Supabase, as now. Who acted
   reaches the change history as session variables; the Kobo token moves
   from Vault to `app_secrets`, encrypted with `HPF_SECRETS_KEY`; the cron
   check reads `NOTIFY_CRON_SECRET`. Sign-in and files still go to Supabase
   (phase 4). Checked by `mariadb_test.ts` on MariaDB 10.11, and the API's
   health check answers from MariaDB.
3. **The routes, area by area — tests run.** With `HPF_TEST_MARIADB` set,
   every database call in the API's 586 tests also goes to MariaDB through
   the client and is compared with the tests' in-memory stand-in: the
   answer, the table afterwards, and the change history it left
   (`supabase/functions/api/mariadb_mirror.ts`; GitHub runs it on every
   push to `mariadb`, differences on the run's summary page). The stand-in
   still decides pass or fail. First full run, 22 December: 586 passed,
   about 33,000 calls, 26,500 answers compared. What it found:
   - **A live bug, not MariaDB's:** a training's page and recording
     attendance at a training sorted `training_attendance` by an `id`
     column it doesn't have, which PostgreSQL refuses (the stand-in
     ignores sorting). Fixed here (`selectIn` takes the column); it reaches
     the live portal only once released through `staging`.
   - **History on MariaDB, made to match:** only the events PostgreSQL's
     trigger fires on are recorded (learners' work: edits and deletions,
     not each new attempt); and because MariaDB runs no triggers for rows
     a foreign key's ON DELETE changes, the 25 such links into tables with
     a history are done by a trigger on the parent instead, so the history
     sees them (the key still refuses orphans; `@hpf_bulk_load = 1` turns
     it off for bulk copies). A county rename (ON UPDATE CASCADE) still
     isn't in the history on MariaDB.
   - The rest (about 400, in 25 groups) are the stand-in's: sample rows
     missing fields a real database fills in or refuses (duplicate codes,
     blank required values), ids each side makes up differently, and a
     test clock MariaDB doesn't share.
4. **Sign-in, files, jobs, email — built.** On the server one Deno
   process answers the three addresses Supabase did, under one public
   address (`SUPABASE_URL` there, e.g. `…/hpf`, passed on by Apache):
   `/functions/v1/api/…` (the API), `/auth/v1/…` and `/storage/v1/…`. So
   the pages change nothing but that address.
   - **Sign-in** (`local_auth.ts`): email and password (Google is off on
     the live site). Accounts are copied with their bcrypt hashes, so
     **nobody needs a new password**. Hour-long ES256 tokens the API checks
     as it checks Supabase's; refresh tokens stored hashed and rotated, a
     reused one ends the session; brakes on password guessing; "Forgot
     password?" emails a link that works once, for an hour, and only leads
     back to the portal. The API's own calls (create an account, block,
     temporary password, change email, last sign-ins) work as before.
   - **Files** (`local_storage.ts`): in `HPF_FILES_DIR`, outside
     `public_html`, reached only through signed links (uploads: two
     hours; views and downloads: as the API asks). Supabase's limits kept
     (library 50 MB; signatures 400 kB, PNG/JPEG). Pages and files share
     one address, so a file can never act as a page (HTML/SVG only
     download; nosniff and a sandbox on everything). Video can be
     scrubbed (range requests).
   - **Jobs, backup, keeping it running** (`server/`): cron runs the two
     hourly jobs as pg_cron did, a nightly database dump that is checked
     before it's kept (35 days, monthly for a year, files monthly), and
     starts the API again within a minute if it stops.
   - **Email**: invitations and "set a new password" both go through the
     mail provider the portal already uses (`MAIL_*`).
   Tested with the pages' own sign-in and upload libraries against
   MariaDB 10.11 (`local_server_test.ts`, in CI), including the whole
   server process started as it will run there.
5. **Trial and switch.** The tools are built: `server/setup.sh` (code,
   settings, Apache pass-through), `server/copy.sh` (the database with
   password hashes, and the stored files — `mariadb/copy-files.ts`), and
   pages built for the server (`server-pages` branch, by
   `.github/workflows/server-pages.yml`) at `www.humanpracticekenya.org/trial/`.
   Steps in [server/README.md](../server/README.md). Then: a full copy on the server at a test address,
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

## The switch (runbook)

Prepared 23 December 2026; the trial at www.humanpracticekenya.org/trial/ is
running on the server with email (the server's own mail, DKIM on).

Before: tell staff the date; ask them to open the portal online beforehand so
queued offline work is sent. Pick a quiet evening.

1. **Pause the live portal:** Supabase → Edge Functions → Secrets, add
   `HPF_PAUSED` = `1`. The API then refuses changes as "retryable" (409):
   reads work, offline work stays queued on devices.
2. **On the server:** `sh ~/hpf/app/server/switch.sh` — the final copy
   (a new short-lived Supabase token; delete it afterwards), the pages on
   www.humanpracticekenya.org, leftovers on the site listed and removed
   only on "yes" (all kept in `~/hpf/pages-before-….tar.gz`).
3. **The old address too:** release the `switch-pages` branch through
   staging — the GitHub Pages build then talks to the server, so queued
   offline work on devices reaches the new database.
4. **Kobo:** re-register the webhook from the portal's Kobo settings
   (it now gives the server's address). **Uptime:** point uptime.yml at
   the server's health address.
5. **Check together:** sign in, open pages, save something, send an
   invitation. Staff sign in once more (sessions don't move; passwords do).

**Going back:** remove `HPF_PAUSED`, and release main without
`switch-pages` — everything is on Supabase again. Anything saved on the
server meanwhile would need copying back by hand, so decide early.

