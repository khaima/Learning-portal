# MariaDB version of the portal's database

Phase 1 of [the move to HPF Kenya's server](../docs/MARIADB-MIGRATION.md).
Nothing here is used by the live portal yet.

| File | What it is |
|---|---|
| `catalog.sql` | Query that reads the live PostgreSQL structure (schema `public`) |
| `catalog.json` | Its result: 65 tables, their columns, keys, checks, indexes, triggers |
| `gen-schema.ts` | Turns `catalog.json` into `schema.sql` |
| `schema.sql` | The database for MariaDB 10.11+ — **generated, don't edit** |
| `schema_test.ts` | Proves `schema.sql` behaves like the PostgreSQL database |
| `copy.ts` | Copies the live data into MariaDB and compares every row and column |
| `db.ts`, `compare.ts` | Connection settings; how values are compared |

## How PostgreSQL maps to MariaDB

- `text` → `MEDIUMTEXT`, or `VARCHAR(255)` where it's a key or indexed;
  `uuid` → `UUID`; `timestamptz` → `DATETIME(6)` kept in UTC;
  `jsonb` and `text[]` → `JSON`; `numeric` → `DECIMAL`.
- Tables use `utf8mb4_bin`: text compares exactly, as in PostgreSQL.
- **Partial unique indexes** (e.g. one *open* scope per county) → a hidden
  generated column that is `NULL` outside the index's `WHERE`, added to the
  key; `lower(name)` keys → a hidden `LOWER()` column.
- **Change history** (`capture_change`) → three triggers per table, written
  out from the catalog. The API names who acted with session variables
  `@hpf_actor_id`, `@hpf_actor_role`, `@hpf_actor_kind`, `@hpf_request_id`,
  `@hpf_route`; `@hpf_skip_change_log = 1` switches it off for bulk copies.
  Secret columns (`pin_*`, `*_hash`, `*_salt`, `*token*`, `*secret*`) never
  enter it. Times in its rows are `YYYY-MM-DDTHH:MM:SS.ffffff+00:00`.
- **Guards** (append-only logs, kept scopes and grants, notifications, final
  M&E reports) → `BEFORE UPDATE/DELETE` triggers with the same messages.
- One CHECK (`staff_scopes_place_check`) is a trigger instead: MariaDB
  doesn't allow a CHECK on a column a foreign key cascades into.
- **Row-level security** has no MariaDB equivalent; the API already checks
  every request's permission and scope.
- `auth.users` → `auth_users` (id, email, bcrypt hash, sign-in dates).

### Known differences the API must allow for (phase 2–3)

- MariaDB doesn't fire triggers for rows changed by a foreign key's
  `ON DELETE CASCADE` / `SET NULL`, so those aren't in the change history.
- `ORDER BY` on text sorts by code point, not by language rules.
- A JSON column holding `null` and an SQL `NULL` aren't told apart by the copy.

## Running it

From `mariadb/`, with [Deno](https://deno.com) 2:

```sh
deno task schema                       # catalog.json → schema.sql
MARIADB_URL=mysql://root@127.0.0.1:3306/hpf_test deno task test
```

After a PostgreSQL migration changes the structure:

```sh
deno task copy --refresh-catalog && deno task schema   # needs the Supabase CLI, logged in
```

Copying the data (reads Supabase, changes nothing there):

```sh
MARIADB_URL=mysql://user:pass@host:3306/hpf deno task copy --check-catalog --fresh
```

`--fresh` **drops every table in that MariaDB database** and loads
`schema.sql`. Staff password hashes are left out unless `--with-passwords`
is given (only for the real move, on HPF's server). The GitHub workflow
*MariaDB* runs the tests on every push to the `mariadb` branch, and the copy
check when started by hand with "copy" ticked.
