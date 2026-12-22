/**
 * The API's own tests, also run on MariaDB (HPF_TEST_MARIADB=<url>).
 *
 * Every database call a test's request makes goes to the in-memory stand-in
 * (test_world.ts) — whose answer the API gets, so the tests mean what they
 * always meant — and the same call goes to MariaDB through mariadb.ts. Before
 * each call MariaDB is brought level with the stand-in's tables; afterwards
 * the two answers, the changed table and the change history are compared.
 * Every difference is written to a report (a folder: HPF_TEST_MARIADB_REPORT, default
 * mariadb-mirror-report/, one file per test file). Nothing here runs unless the variable is set.
 *
 * The stand-in simplifies some things (it ignores column lists, `not`,
 * `like`, ordering outside the change history); those parts aren't compared.
 */
import { createMariaClient, type MariaClient, type Result, toDb } from "./mariadb.ts";
import META_JSON from "./mariadb_meta.json" with { type: "json" };

// deno-lint-ignore no-explicit-any
type Any = any;
type Row = Record<string, Any>;
type Call = [string, unknown[]];
type Meta = Record<string, { pk: string[]; cols: Record<string, string>; auto: string | null }>;
const META = META_JSON as unknown as Meta;

export type Finding = {
  kind: string;
  table: string;
  op: string;
  route: string | null;
  detail: string;
  columns?: string[];
};

const GUARDED = new Set(["audit_log", "change_log", "dq_issue_events", "notification_events", "sync_events", "me_reports", "notifications", "staff_scopes", "permission_grants"]);
const MUTATIONS = new Set(["insert", "update", "upsert", "delete"]);
const q = (id: string) => "`" + id + "`";

const findings: Finding[] = [];
let calls = 0, compared = 0;
let client: MariaClient | null = null;
let raw: Any = null;
let ready: Promise<void> | null = null;
let lock: Promise<unknown> = Promise.resolve();
let t0 = 0;
const timing = { sync: 0, fake: 0, maria: 0, compare: 0 };
const synced = new Map<string, string>();
const unsyncable = new Map<string, string>();

async function init(url: string, context: () => Record<string, string> | null) {
  const { connect, loadSchema } = await import("../../../mariadb/db.ts");
  raw = await connect(url);
  // The stand-in's ids ("teacher-id") aren't UUIDs; here UUID columns are text.
  const sql = (await Deno.readTextFile(new URL("../../../mariadb/schema.sql", import.meta.url)))
    .replace(/ UUID (NOT NULL|NULL)/g, " VARCHAR(255) $1");
  await loadSchema(raw, sql);
  // Level-setting is lenient: the stand-in's rows leave out columns they don't need.
  await raw.query("SET sql_mode = 'NO_ENGINE_SUBSTITUTION', FOREIGN_KEY_CHECKS = 0, @hpf_skip_change_log = 1, @hpf_bulk_load = 1");
  client = createMariaClient({ url, context, cronSecret: "c".repeat(64), secretsKey: btoa(String.fromCharCode(...new Uint8Array(32))) });
  globalThis.addEventListener("unload", writeReport);
}

function note(f: Finding) {
  findings.push(f);
}

// ── Bringing MariaDB level with the stand-in ──────────────────────────────

async function syncTable(db: Row, t: string) {
  const rows: Row[] = db[t] ?? [];
  const meta = META[t];
  await raw.query(GUARDED.has(t) ? `TRUNCATE TABLE ${q(t)}` : `DELETE FROM ${q(t)}`);
  unsyncable.delete(t);
  if (!rows.length) return;
  // All at once; row by row only to find the one that doesn't fit.
  const all = [...new Set(rows.flatMap((r) => Object.keys(r).filter((c) => meta.cols[c] && r[c] !== undefined)))];
  try {
    const vals = rows.map((r) => all.map((c) => r[c] === undefined ? null : toDb(meta.cols[c], r[c])));
    await raw.query(`INSERT INTO ${q(t)} (${all.map(q).join(", ")}) VALUES ?`, [vals]);
    return;
  } catch {
    await raw.query(GUARDED.has(t) ? `TRUNCATE TABLE ${q(t)}` : `DELETE FROM ${q(t)}`);
  }
  for (const r of rows) {
    const cols = Object.keys(r).filter((c) => meta.cols[c] && r[c] !== undefined);
    try {
      const vals = cols.map((c) => toDb(meta.cols[c], r[c]));
      await raw.query(`INSERT INTO ${q(t)} (${cols.map(q).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, vals);
    } catch (e) {
      unsyncable.set(t, (e as Error).message.slice(0, 200));
    }
  }
}

async function syncAll(db: Row, users: Row, only: string[] | null) {
  // A table whose contents match what MariaDB holds needs nothing, whichever test it's from.
  for (const t of only ?? Object.keys(META).filter((x) => x !== "change_log")) {
    if (!META[t]) continue;
    const h = JSON.stringify(db[t] ?? []);
    if (synced.get(t) === h) continue;
    await syncTable(db, t);
    synced.set(t, h);
  }
  // Sign-in accounts behind profiles (Supabase Auth's users).
  const ids = new Set<string>([...Object.values(users).map((u: Any) => u.id), ...(db.profiles ?? []).map((p: Row) => p.id), "new-user", "new-id"]);
  const h = [...ids].sort().join(",");
  if (synced.get("auth_users") !== h) {
    await raw.query("DELETE FROM auth_users");
    for (const id of ids) await raw.query("INSERT IGNORE INTO auth_users (id) VALUES (?)", [id]);
    synced.set("auth_users", h);
  }
}

// ── Comparing ─────────────────────────────────────────────────────────────

const ISO = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/;
function norm(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (typeof v === "string" && ISO.test(v)) {
    const t = Date.parse(v.replace(" ", "T"));
    return Number.isNaN(t) ? v : { t };
  }
  if (Array.isArray(v)) return v.map(norm);
  // A key holding undefined isn't stored (JSON has no undefined).
  if (typeof v === "object") return Object.fromEntries(Object.keys(v as Row).filter((k) => (v as Row)[k] !== undefined).sort().map((k) => [k, norm((v as Row)[k])]));
  return v;
}
function same(a: unknown, b: unknown): boolean {
  const x = norm(a), y = norm(b);
  // Times the database sets itself ("now") differ by the moments between the two runs.
  if (x && y && typeof x === "object" && typeof y === "object" && "t" in x && "t" in y) {
    return Math.abs((x as { t: number }).t - (y as { t: number }).t) < 5000;
  }
  return JSON.stringify(x) === JSON.stringify(y);
}

function firstDiff(a: unknown, b: unknown, path: string): string {
  if (JSON.stringify(a) === JSON.stringify(b)) return "";
  if (a && b && typeof a === "object" && typeof b === "object" && !("t" in a)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = firstDiff((a as Row)[k], (b as Row)[k], `${path}.${k}`);
      if (d) return d;
    }
  }
  return `${path}: ${JSON.stringify(a)?.slice(0, 120)} vs ${JSON.stringify(b)?.slice(0, 120)}`;
}

/** Columns where the stand-in's row and MariaDB's differ (only those both know). */
function rowDiff(table: string, fake: Row, maria: Row, only: Set<string> | null): string[] {
  const meta = META[table];
  const out: string[] = [];
  for (const k of Object.keys(fake)) {
    if (!meta?.cols[k] || fake[k] === undefined) continue;
    if (generatedId(table, k, fake[k])) continue;
    if (only && !only.has(k)) continue;
    if (!(k in maria)) continue;
    if (!same(fake[k], maria[k])) out.push(k);
  }
  return out;
}

/** Ids each side makes up for itself on insert (the stand-in "learners_1", MariaDB a UUID or a number). */
function generatedId(table: string, c: string, v: unknown): boolean {
  const m = META[table] as Row | undefined;
  return m?.auto === c || (m?.uuid ?? []).includes(c) || (typeof v === "string" && v.startsWith(`${table}_`));
}

function pkOf(table: string, r: Row): string | null {
  const pk = META[table]?.pk ?? [];
  if (pk.some((c) => generatedId(table, c, r[c]))) return null;
  if (!pk.length || pk.some((c) => r[c] === undefined || r[c] === null)) return null;
  return pk.map((c) => String(r[c])).join("\u0001");
}

function compareRows(table: string, op: string, route: string | null, fake: Row[], maria: Row[], only: Set<string> | null, what: string) {
  compared++;
  if (fake.length !== maria.length) {
    note({ kind: `${what}: row count`, table, op, route, detail: `stand-in ${fake.length}, MariaDB ${maria.length}` });
    return;
  }
  // Pair rows by key when MariaDB's answer has it, else by the closest row not yet paired.
  const byPk = new Map(maria.map((r) => [pkOf(table, r), r]));
  const left = new Set(maria);
  const cols = new Set<string>();
  for (const f of fake) {
    const k = pkOf(table, f);
    let m = k ? byPk.get(k) : undefined;
    if (!m) {
      let best = Infinity;
      for (const x of left) {
        const d = rowDiff(table, f, x, only).length;
        if (d < best) { best = d; m = x; }
      }
    }
    if (m) left.delete(m);
    if (!m) {
      if (Deno.env.get("HPF_TEST_MARIADB_DEBUG")) console.log("MIRROR", what, table, JSON.stringify(lastCalls), "fake:", JSON.stringify(fake).slice(0, 300), "maria:", JSON.stringify(maria).slice(0, 300));
      note({ kind: `${what}: row missing`, table, op, route, detail: `no MariaDB row for key ${k ?? "(none)"}` });
      return;
    }
    for (const c of rowDiff(table, f, m, only)) {
      cols.add(c);
      if (Deno.env.get("HPF_TEST_MARIADB_DEBUG")) console.log("MIRROR diff", table, c, firstDiff(norm(f[c]), norm(m[c]), ""));
    }
  }
  if (cols.size) note({ kind: `${what}: values differ`, table, op, route, detail: [...cols].join(", "), columns: [...cols] });
}

function selected(calls: Call[]): Set<string> | null {
  const sel = calls.find(([m]) => m === "select");
  const cols = String(sel?.[1][0] ?? "*");
  if (cols.includes("*")) return null;
  return new Set(cols.split(",").map((s) => s.trim()).filter((s) => /^\w+$/.test(s)));
}

type HistSig = string;
const histSig = (r: Row): HistSig =>
  JSON.stringify([r.table_name, generatedId(r.table_name, META[r.table_name]?.pk?.[0] ?? "id", r.record_id) || /^[0-9a-f-]{36}$|^\d+$/.test(String(r.record_id)) ? "*" : String(r.record_id ?? ""), r.op, [...(r.changed ?? [])].sort(), r.actor_id ?? null, r.actor_kind ?? null, r.route ?? null, r.school_id ?? null, r.county ?? null]);

async function compare(table: string, list: Call[], fakeRes: Result, mariaRes: Result, db: Row, histBefore: { fake: number; maria: number }) {
  const op = list.find(([m]) => MUTATIONS.has(m))?.[0] ?? "select";
  const route = currentRoute();
  const unmodelled = list.some(([m]) => ["not", "like", "or", "filter", "match"].includes(m));
  const ordered = list.some(([m]) => m === "order") && table === "change_log";
  const sliced = list.some(([m]) => m === "limit" || m === "range");
  const failingReads = (db as { __fail_reads?: string[] }).__fail_reads?.includes(table);

  if (unsyncable.has(table)) {
    note({ kind: "not compared: stand-in rows don't fit the schema", table, op, route, detail: unsyncable.get(table)! });
    return;
  }
  if (mariaRes.error && !fakeRes.error) {
    if (Deno.env.get("HPF_TEST_MARIADB_DEBUG")) console.log("MIRROR error", table, mariaRes.error.message, JSON.stringify(lastCalls).slice(0, 700));
    note({ kind: "MariaDB error where the stand-in had none", table, op, route, detail: `${mariaRes.error.code}: ${mariaRes.error.message}`.slice(0, 300) });
    return;
  }
  if (fakeRes.error && !mariaRes.error) {
    if (!failingReads) note({ kind: "stand-in error, MariaDB none", table, op, route, detail: fakeRes.error.message });
    return;
  }
  if (fakeRes.error || mariaRes.error) return;
  if (unmodelled) return;

  if (fakeRes.data === null && mariaRes.data === null) {
    if (fakeRes.count != null && mariaRes.count != null && fakeRes.count !== mariaRes.count) {
      note({ kind: "count differs", table, op, route, detail: `stand-in ${fakeRes.count}, MariaDB ${mariaRes.count}` });
    }
  } else if (op !== "select" && !list.some(([m]) => m === "select")) {
    // A write without .select(): Supabase answers no rows (the stand-in answers them anyway).
  } else if (!sliced || ordered) {
    const fa = Array.isArray(fakeRes.data) ? fakeRes.data : fakeRes.data == null ? [] : [fakeRes.data];
    const ma = Array.isArray(mariaRes.data) ? mariaRes.data : mariaRes.data == null ? [] : [mariaRes.data];
    compareRows(table, op, route, fa, ma, selected(list), "answer");
  }

  if (op !== "select") {
    // The table afterwards.
    const [rows] = await raw.query(`SELECT * FROM ${q(table)}`);
    const shaped = await client!.from(table).select("*");
    const before = findings.length;
    compareRows(table, op, route, db[table] ?? [], shaped.data ?? (rows as Row[]), null, "table after");
    const level = findings.length === before;
    // The change history it left.
    const fakeNew: Row[] = (db.change_log ?? []).slice(histBefore.fake);
    const mh = await client!.from("change_log").select("*").gt("id", histBefore.maria).order("id");
    // A blank county stays blank in PostgreSQL's history (and MariaDB's); the stand-in looks up the school's.
    const blank = new Set(((mh.data ?? []) as Row[]).filter((r) => r.county === "").map((r) => `${r.table_name}:${r.record_id}`));
    const loose = (r: Row) => blank.has(`${r.table_name}:${r.record_id}`) ? { ...r, county: null } : r;
    const a = fakeNew.map(loose).map(histSig).sort(), b = ((mh.data ?? []) as Row[]).map(loose).map(histSig).sort();
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      note({ kind: "change history differs", table, op, route, detail: `stand-in ${JSON.stringify(a)} / MariaDB ${JSON.stringify(b)}`.slice(0, 3000) });
    }
    // Level again: no reload needed. The history is reloaded when next read.
    if (level) synced.set(table, JSON.stringify(db[table] ?? []));
    else synced.delete(table);
    synced.delete("change_log");
    // A foreign key's ON DELETE/UPDATE may have changed tables that point here.
    for (const [t, m] of Object.entries(META as Record<string, Row>)) {
      if (Object.values(m.fks ?? {}).some((fk) => (fk as string[])[0] === table)) synced.delete(t);
    }
  }
}

let currentRoute: () => string | null = () => null;
let lastCalls: Call[] = [];

async function run(url: string, fake: Any, db: Row, users: Row, table: string, list: Call[], context: () => Record<string, string> | null): Promise<Result> {
  try {
    return await runMirrored(url, fake, db, users, table, list, context);
  } catch (e) {
    // The mirror's own trouble never reaches the API: it gets the stand-in's answer.
    note({ kind: "mirror failed", table, op: list[0]?.[0] ?? "", route: currentRoute(), detail: String(e).slice(0, 300) });
    if (Deno.env.get("HPF_TEST_MARIADB_DEBUG")) console.log("MIRROR failed", table, String(e).slice(0, 300));
    synced.clear();
    return await list.reduce((b, [m, a]) => b[m](...a), fake.from(table)) as Result;
  }
}

async function runMirrored(url: string, fake: Any, db: Row, users: Row, table: string, list: Call[], context: () => Record<string, string> | null): Promise<Result> {
  ready ??= init(url, context);
  await ready;
  calls++;
  t0 = performance.now();
  const isWrite = list.some(([m]) => MUTATIONS.has(m));
  // A read needs its own table (and any it embeds); a write, every table its links may check.
  const embeds = list.filter(([m]) => m === "select").flatMap(([, a]) => [...String(a[0] ?? "").matchAll(/(\w+)\s*\(/g)].map((x) => x[1]));
  await syncAll(db, users, isWrite ? null : [table, ...embeds]);
  if (isWrite && table === "change_log") await syncAll(db, users, ["change_log"]);
  timing.sync += performance.now() - t0;
  const histBefore = { fake: (db.change_log ?? []).length, maria: 0 };
  if (isWrite) {
    const [r] = await raw.query("SELECT COALESCE(MAX(id), 0) AS n FROM change_log");
    histBefore.maria = Number((r as Row[])[0].n);
  }
  lastCalls = list;
  const replay = (base: Any) => list.reduce((b, [m, a]) => b[m](...a), base);
  t0 = performance.now();
  const fakeRes = await replay(fake.from(table)) as Result;
  timing.fake += performance.now() - t0;
  let mariaRes: Result;
  try {
    t0 = performance.now();
    mariaRes = await replay(client!.from(table)) as Result;
    timing.maria += performance.now() - t0;
  } catch (e) {
    note({ kind: "MariaDB client threw", table, op: list[0]?.[0] ?? "", route: currentRoute(), detail: String(e).slice(0, 300) });
    return fakeRes;
  }
  try {
    t0 = performance.now();
    await compare(table, list, fakeRes, mariaRes, db, histBefore);
    timing.compare += performance.now() - t0;
  } catch (e) {
    note({ kind: "mirror couldn't compare", table, op: "", route: currentRoute(), detail: String(e).slice(0, 300) });
  }
  return fakeRes;
}

/** The stand-in, with every from() call also made on MariaDB and compared. */
export function mirror(fake: Any, db: Row, users: Row, url: string, context: () => Record<string, string> | null) {
  currentRoute = () => context()?.["x-hpf-route"] ?? null;
  const from = (table: string) => {
    const list: Call[] = [];
    const rec: Any = new Proxy({}, {
      get(_t, prop: string) {
        if (prop === "then") {
          return (res: Any, rej: Any) => {
            const p = lock.then(() => run(url, fake, db, users, table, list, context));
            lock = p.catch(() => {});
            return p.then(res, rej);
          };
        }
        return (...args: unknown[]) => { list.push([prop, args]); return rec; };
      },
    });
    return rec;
  };
  return { from, rpc: fake.rpc, auth: fake.auth, storage: fake.storage };
}

function writeReport() {
  // Each test file runs on its own: one report per file, in one folder.
  const dir = Deno.env.get("HPF_TEST_MARIADB_REPORT") ?? "mariadb-mirror-report";
  Deno.mkdirSync(dir, { recursive: true });
  const path = `${dir}/${crypto.randomUUID().slice(0, 8)}.json`;
  const groups = new Map<string, { kind: string; table: string; op: string; detail: string; routes: Set<string>; n: number }>();
  for (const f of findings) {
    const key = `${f.kind}|${f.table}|${f.op}|${f.kind.includes("values") || f.kind.includes("error") ? f.detail : ""}`;
    const g = groups.get(key) ?? { kind: f.kind, table: f.table, op: f.op, detail: f.detail, routes: new Set<string>(), n: 0 };
    g.n++;
    if (f.route) g.routes.add(f.route);
    groups.set(key, g);
  }
  const list = [...groups.values()].sort((a, b) => b.n - a.n).map((g) => ({ ...g, routes: [...g.routes].slice(0, 8) }));
  if (!calls) return;
  Deno.writeTextFileSync(path, JSON.stringify({ calls, compared, findings: findings.length, groups: list }, null, 1));
  console.log(`timing ms: ${JSON.stringify(Object.fromEntries(Object.entries(timing).map(([k, v]) => [k, Math.round(v)])))}`);
  console.log(`\nMariaDB mirror: ${calls} database calls, ${compared} compared, ${findings.length} differences in ${list.length} groups → ${path}`);
}
