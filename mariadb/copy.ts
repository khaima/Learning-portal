// Copies the portal's live PostgreSQL data (Supabase) into MariaDB, then
// compares every row and column. Prints table names, counts and column names
// only — never a value — so its output is safe in a public CI log.
//
//   MARIADB_URL=mysql://user:pass@host:3306/hpf deno task copy [options]
//
//   --fresh            drop every table in that MariaDB database and load schema.sql first
//   --replace          empty the tables before copying (otherwise they must be empty)
//   --with-passwords   also copy staff password hashes (bcrypt) — for the real move only
//   --check-catalog    stop if the live structure differs from catalog.json
//   --refresh-catalog  write the live structure to catalog.json, then stop
//
// It reads through Supabase's Management API (the same query endpoint the
// CLI's `supabase db query --linked` uses, read-only), so it needs only
// SUPABASE_ACCESS_TOKEN — no CLI, so it runs on HPF Kenya's server too.
// Reading changes nothing in Supabase. The copy isn't one snapshot: while the portal
// is in use, rows written during the copy may be missed — the final move is
// done with the portal paused.
import type { Catalog, Col } from "./gen-schema.ts";
import { AUTH_TABLE } from "./gen-schema.ts";
import { type Conn, connect, loadSchema } from "./db.ts";
import { norm } from "./compare.ts";

const REF = Deno.env.get("SUPABASE_PROJECT_REF") ?? "fwpqytrdlmxymvegvgji";
const TOKEN = Deno.env.get("SUPABASE_ACCESS_TOKEN") ?? "";
const args = new Set(Deno.args);
const here = new URL(".", import.meta.url);

// ── Reading PostgreSQL ─────────────────────────────────────────────────────


if (!TOKEN && !args.has("--help")) throw new Error("Set SUPABASE_ACCESS_TOKEN (Supabase → Account → Access tokens).");

async function pg<T>(sql: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    let res: Response | null = null;
    try {
      res = await fetch(`${(Deno.env.get("SUPABASE_API_URL") ?? "https://api.supabase.com").replace(/\/$/, "")}/v1/projects/${REF}/database/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        // Not the API's read_only mode: its account can't see triggers or
        // constraints (information_schema hides them), so the structure check
        // would be wrong. Every query here is a SELECT; nothing is written.
        body: JSON.stringify({ query: sql }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch { /* the network: try again below */ }
    if (res?.ok) {
      const rows = await res.json();
      const row = Array.isArray(rows) ? rows[0] : rows?.rows?.[0];
      if (!row) throw new Error("no result from Supabase");
      return Object.values(row)[0] as T;
    }
    const status = res?.status ?? 0;
    // The API's own message (a refused token, a syntax error), never data.
    const why = res ? (await res.text()).slice(0, 300) : "no answer";
    if (status === 401 || status === 403) throw new Error(`Supabase refused the access token (${status}).`);
    if (attempt >= 4 || (status >= 400 && status < 500 && status !== 429)) throw new Error(`Supabase query failed (${status}): ${why}`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
}

const qi = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** How each column is read, so it arrives exactly: no float rounding, UTC times. */
function pgSelect(c: Col): string {
  const v = qi(c.c);
  switch (c.udt) {
    case "timestamptz": return `to_char(${v} at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') as ${v}`;
    case "date":
    case "numeric":
    case "int8":
    case "uuid": return `${v}::text as ${v}`;
    case "_text": return `to_jsonb(${v}) as ${v}`;
    default: return v;
  }
}

/** A value ready for MariaDB. */
function toMaria(udt: string, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (udt === "jsonb" || udt === "json" || udt === "_text") return JSON.stringify(v);
  if (udt === "bool") return v ? 1 : 0;
  return v;
}

// ── Plan ───────────────────────────────────────────────────────────────────

type Tbl = { name: string; source: string; cols: Col[]; pk: string[] };

function tablesOf(cat: Catalog): Tbl[] {
  const by = new Map<string, Col[]>();
  for (const c of cat.columns) (by.get(c.t) ?? by.set(c.t, []).get(c.t)!).push(c);
  const pks = new Map(cat.cons.filter((c) => c.type === "p").map((c) => [c.t, c.def.match(/\(([^)]*)\)/)![1].split(", ").map((s) => s.replace(/"/g, ""))]));
  const out: Tbl[] = [...by.entries()].sort().map(([name, cols]) => ({
    name, source: `public.${qi(name)}`, cols: cols.sort((a, b) => a.pos - b.pos), pk: pks.get(name) ?? [],
  }));
  for (const t of out) if (!t.pk.length) throw new Error(`${t.name} has no primary key`);
  // Supabase's auth.users → auth_users (the columns the portal needs).
  const ts = (c: string): Col => ({ t: AUTH_TABLE, c, pos: 0, type: "", udt: "timestamptz", null: "YES", def: null, len: null, prec: null, scale: null, ident: "NO" });
  const col = (c: string, udt: string): Col => ({ ...ts(c), udt });
  out.unshift({
    name: AUTH_TABLE, source: "auth.users", pk: ["id"],
    cols: [col("id", "uuid"), col("email", "text"), col("encrypted_password", "text"), ts("email_confirmed_at"),
      ts("last_sign_in_at"), ts("banned_until"), col("raw_app_meta_data", "jsonb"), col("raw_user_meta_data", "jsonb"),
      ts("created_at"), ts("updated_at"), ts("deleted_at")],
  });
  return out;
}

function selectList(t: Tbl): string {
  return t.cols.map((c) =>
    t.name === AUTH_TABLE && c.c === "encrypted_password" && !args.has("--with-passwords")
      ? `null::text as ${qi(c.c)}`
      : pgSelect(c)
  ).join(", ");
}

// ── Main ───────────────────────────────────────────────────────────────────

async function liveCatalog(): Promise<Catalog> {
  const cat = await pg<Catalog>(await Deno.readTextFile(new URL("catalog.sql", here)));
  for (const k of Object.keys(catalog) as (keyof Catalog)[]) {
    if (!Array.isArray(cat?.[k])) throw new Error(`Supabase's answer has no ${String(k)} list — the structure couldn't be read.`);
  }
  cat.triggers.sort((a, b) => (a.t + a.name + a.ev < b.t + b.name + b.ev ? -1 : 1));
  return cat;
}

const sortKeys = (v: unknown): unknown =>
  v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]))
    : Array.isArray(v) ? v.map(sortKeys) : v;
const catalogText = (c: Catalog) => JSON.stringify(sortKeys(c), null, 1) + "\n";

const catalog: Catalog = JSON.parse(await Deno.readTextFile(new URL("catalog.json", here)));

if (args.has("--refresh-catalog")) {
  await Deno.writeTextFile(new URL("catalog.json", here), catalogText(await liveCatalog()));
  console.log("wrote mariadb/catalog.json — now run: deno task schema");
  Deno.exit(0);
}

if (args.has("--check-catalog")) {
  const live = await liveCatalog();
  if (catalogText(live) !== catalogText(catalog)) {
    const names = (c: Catalog) => new Set(c.columns.map((x) => `${x.t}.${x.c}`));
    const a = names(catalog), b = names(live);
    const added = [...b].filter((x) => !a.has(x)), gone = [...a].filter((x) => !b.has(x));
    console.error("The live database's structure differs from mariadb/catalog.json.");
    if (added.length) console.error(`  new columns: ${added.join(", ")}`);
    if (gone.length) console.error(`  removed columns: ${gone.join(", ")}`);
    console.error("Run: deno task copy --refresh-catalog && deno task schema, then commit both.");
    Deno.exit(1);
  }
  console.log("Live structure matches mariadb/catalog.json.");
}

const db: Conn = await connect();
const tables = tablesOf(catalog);
const started = Date.now();

if (args.has("--fresh")) {
  const n = await loadSchema(db);
  console.log(`Loaded schema.sql (${n} statements).`);
}

await db.query("SET FOREIGN_KEY_CHECKS = 0, UNIQUE_CHECKS = 1, @hpf_skip_change_log = 1, @hpf_bulk_load = 1");
const countIn = async (t: string) => Number(((await db.query(`SELECT COUNT(*) AS n FROM \`${t}\``))[0] as { n: string }[])[0].n);

for (const t of tables) {
  const n = await countIn(t.name);
  if (!n) continue;
  if (!args.has("--replace")) throw new Error(`${t.name} already has ${n} rows: pass --replace (or --fresh) to empty it`);
  await db.query(`TRUNCATE TABLE \`${t.name}\``);
}

// Exact counts first, to plan pages.
// PostgreSQL takes at most 100 arguments per function: 40 tables (80) per
// jsonb_build_object, joined with ||.
const countParts: string[] = [];
for (let i = 0; i < tables.length; i += 40) {
  countParts.push(`jsonb_build_object(${tables.slice(i, i + 40).map((t) => `'${t.name}', (select count(*) from ${t.source})`).join(", ")})`);
}
const counts = await pg<Record<string, number>>(`select (${countParts.join(" || ")}) as counts`);

type Page = { t: Tbl; offset: number; limit: number };
const pages: Page[][] = [];
let batch: Page[] = [], batchRows = 0;
const flush = () => { if (batch.length) pages.push(batch); batch = []; batchRows = 0; };
for (const t of tables) {
  const n = counts[t.name];
  const heavy = t.cols.some((c) => c.udt === "jsonb") ? 250 : 1000;
  if (n > heavy) {
    flush();
    for (let o = 0; o < n; o += heavy) pages.push([{ t, offset: o, limit: heavy }]);
    continue;
  }
  if (batchRows + n > 1500 || batch.length >= 12) flush();
  batch.push({ t, offset: 0, limit: Math.max(n, 1) + 1000 }); // headroom for rows added meanwhile
  batchRows += n;
}
flush();

const source = new Map<string, Map<string, Record<string, unknown>>>(); // table → pk → row
const keyOf = (t: Tbl, r: Record<string, unknown>) => t.pk.map((k) => String(r[k])).join("\u0001");

let done = 0;
for (const group of pages) {
  const sql = `select json_build_object(${group.map((p, i) =>
    `'p${i}', (select coalesce(json_agg(r), '[]'::json) from (select ${selectList(p.t)} from ${p.t.source} order by ${p.t.pk.map(qi).join(", ")} limit ${p.limit} offset ${p.offset}) r)`
  ).join(", ")}) as batch`;
  const res = await pg<Record<string, Record<string, unknown>[]>>(sql);
  for (const [i, p] of group.entries()) {
    const rows = res[`p${i}`];
    const map = source.get(p.t.name) ?? source.set(p.t.name, new Map()).get(p.t.name)!;
    for (const r of rows) map.set(keyOf(p.t, r), r);
    const names = p.t.cols.map((c) => `\`${c.c}\``).join(", ");
    for (let k = 0; k < rows.length; k += 200) {
      const chunk = rows.slice(k, k + 200).map((r) => p.t.cols.map((c) => toMaria(c.udt, r[c.c])));
      await db.query(`INSERT INTO \`${p.t.name}\` (${names}) VALUES ?`, [chunk]);
    }
  }
  done += group.length;
  console.log(`  read and wrote ${done}/${pages.flat().length} pages`);
}

// ── Compare ────────────────────────────────────────────────────────────────

type Result = { table: string; live: number; read: number; copied: number; missing: number; extra: number; differing: number; columns: string[] };
const results: Result[] = [];
for (const t of tables) {
  const src = source.get(t.name) ?? new Map();
  const [rows] = await db.query(`SELECT ${t.cols.map((c) => `\`${c.c}\``).join(", ")} FROM \`${t.name}\``);
  const got = new Map<string, Record<string, unknown>>();
  for (const r of rows as Record<string, unknown>[]) got.set(keyOf(t, r), r);
  const res: Result = { table: t.name, live: counts[t.name], read: src.size, copied: got.size, missing: 0, extra: 0, differing: 0, columns: [] };
  const cols = new Set<string>();
  for (const [k, s] of src) {
    const m = got.get(k);
    if (!m) { res.missing++; continue; }
    let differs = false;
    for (const c of t.cols) {
      if (norm(c.udt, s[c.c]) !== norm(c.udt, m[c.c])) { differs = true; cols.add(c.c); }
    }
    if (differs) res.differing++;
  }
  for (const k of got.keys()) if (!src.has(k)) res.extra++;
  res.columns = [...cols].sort();
  results.push(res);
}

const bad = results.filter((r) => r.missing || r.extra || r.differing);
const lines = [
  "| Table | Live rows | Copied | Missing | Extra | Differing | Columns that differ |",
  "|---|---:|---:|---:|---:|---:|---|",
  ...results.map((r) =>
    `| ${r.table} | ${r.live} | ${r.copied} | ${r.missing || ""} | ${r.extra || ""} | ${r.differing || ""} | ${r.columns.join(", ")} |`
  ),
];
const total = results.reduce((n, r) => n + r.copied, 0);
const verdict = bad.length
  ? `**${bad.length} table(s) differ** — see above.`
  : `All ${results.length} tables match: ${total} rows, every column compared. (${Math.round((Date.now() - started) / 1000)} s)`;
console.log("\n" + lines.join("\n") + "\n\n" + verdict);
const summary = Deno.env.get("GITHUB_STEP_SUMMARY");
if (summary) await Deno.writeTextFile(summary, `## Copy to MariaDB\n\n${lines.join("\n")}\n\n${verdict}\n`, { append: true });

const moved = results.filter((r) => r.live !== r.read);
if (moved.length) console.log(`Changed in the live portal during the copy: ${moved.map((r) => r.table).join(", ")}`);
if (!args.has("--with-passwords")) console.log("Staff password hashes were not copied (pass --with-passwords for the real move).");

await db.end();
Deno.exit(bad.length ? 1 : 0);
