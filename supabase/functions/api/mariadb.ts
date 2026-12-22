/**
 * The API's database on MariaDB (HPF Kenya's own server — docs/MARIADB-MIGRATION.md).
 *
 * A stand-in for the Supabase client with the same interface the API uses —
 * from(table).select/insert/update/upsert/delete, the filters, order,
 * limit/range, single/maybeSingle, counts, rpc — answering in the same
 * shapes PostgREST does, so index.ts runs unchanged:
 *   times    "2026-10-03T08:01:02.123456+00:00" (PostgreSQL's timestamptz)
 *   booleans true/false, numbers as numbers, JSON and arrays parsed
 *   errors   { message, code } with PostgreSQL's codes (23505 duplicate, 23503 link, …)
 *
 * Who made a change reaches the change-history triggers as session variables
 * (@hpf_actor_id, …), set on the connection before every write — on Supabase
 * the same values travel as request headers.
 *
 * Column types come from mariadb_meta.json, generated with the schema
 * (mariadb/gen-schema.ts). Sign-in (auth) and files (storage) are passed to
 * another client until they move too (phase 3).
 */
import META_JSON from "./mariadb_meta.json" with { type: "json" };

// deno-lint-ignore no-explicit-any
type Any = any;
type Row = Record<string, unknown>;
export type DbError = { message: string; code: string; details: string | null; hint: string | null };
export type Result = { data: Any; error: DbError | null; count: number | null; status: number; statusText: string };
type TableMeta = { pk: string[]; cols: Record<string, string>; auto: string | null; uuid: string[]; fks: Record<string, [string, string]> };
const META = META_JSON as unknown as Record<string, TableMeta>;

export type ChangeContext = () => Record<string, string> | null;
export type MariaOptions = {
  url: string;
  context?: ChangeContext;
  /** Answers .auth and .storage until those move off Supabase. */
  passthrough?: { auth?: unknown; storage?: unknown };
  /** For rpc("notify_cron_secret_ok"). */
  cronSecret?: string;
  /** Base64 of 32 bytes: encrypts app_secrets (the Kobo token). */
  secretsKey?: string;
  poolSize?: number;
};

// ── Values: PostgreSQL shapes in, MariaDB out, and back ────────────────────

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** Any timestamp the API sends → "YYYY-MM-DD HH:MM:SS.ffffff" in UTC. */
export function tsToDb(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) v = v.toISOString();
  const s = String(v).trim();
  const m = s.match(/^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d(?::\d\d)?)(\.\d+)?)?\s*(Z|[+-]\d\d(?::?\d\d)?)?$/i);
  if (!m) {
    const t = Date.parse(s);
    if (Number.isNaN(t)) throw new DbFail("22007", `invalid input syntax for type timestamp with time zone: "${s}"`);
    return tsToDb(new Date(t));
  }
  const [, date, time = "00:00:00", frac = "", zone = "Z"] = m;
  const z = zone.toUpperCase() === "Z" ? "Z" : zone.length === 3 ? `${zone}:00` : zone.includes(":") ? zone : `${zone.slice(0, 3)}:${zone.slice(3)}`;
  const base = Date.parse(`${date}T${time.length === 5 ? time + ":00" : time}${z}`);
  if (Number.isNaN(base)) throw new DbFail("22007", `invalid input syntax for type timestamp with time zone: "${s}"`);
  const d = new Date(base);
  const micro = (frac.slice(1) + "000000").slice(0, 6);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${micro}`;
}

/** "YYYY-MM-DD HH:MM:SS.ffffff" → "YYYY-MM-DDTHH:MM:SS.fff+00:00", as PostgreSQL prints it. */
export function tsFromDb(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const m = String(v).match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)(?:\.(\d+))?$/);
  if (!m) return String(v);
  const frac = (m[3] ?? "").replace(/0+$/, "");
  return `${m[1]}T${m[2]}${frac ? "." + frac : ""}+00:00`;
}

export function toDb(udt: string, v: unknown): unknown {
  if (v === undefined || v === null) return v;
  switch (udt) {
    case "timestamptz": return tsToDb(v);
    case "date": {
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      const m = String(v).match(/^\d{4}-\d\d-\d\d/);
      if (!m) throw new DbFail("22007", `invalid input syntax for type date: "${v}"`);
      return m[0];
    }
    case "bool": return v === true || v === "true" || v === "t" || v === 1 || v === "1" ? 1 : 0;
    case "jsonb":
    case "json":
    case "_text": return JSON.stringify(v);
    default:
      if (typeof v === "object") return JSON.stringify(v);
      return v;
  }
}

export function fromDb(udt: string, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  switch (udt) {
    case "timestamptz": return tsFromDb(v);
    case "bool": return v === 1 || v === "1" || v === true;
    case "int2":
    case "int4":
    case "int8":
    case "numeric": return Number(v);
    case "jsonb":
    case "json":
    case "_text": return typeof v === "string" ? JSON.parse(v) : v;
    default: return typeof v === "string" ? v : String(v);
  }
}

// ── Errors ─────────────────────────────────────────────────────────────────

class DbFail extends Error {
  constructor(public code: string, message: string, public details: string | null = null) { super(message); }
}

/** A MariaDB error as PostgreSQL / PostgREST would have reported it. */
export function toDbError(e: unknown): DbError {
  if (e instanceof DbFail) return { message: e.message, code: e.code, details: e.details, hint: null };
  const err = e as { errno?: number; sqlMessage?: string; message?: string };
  const msg = err.sqlMessage ?? err.message ?? String(e);
  const key = msg.match(/for key '(?:[^.']*\.)?([^']+)'/)?.[1];
  const map: Record<number, [string, string]> = {
    1062: ["23505", `duplicate key value violates unique constraint "${key ?? "unknown"}"`],
    1451: ["23503", "update or delete violates a foreign key constraint"],
    1452: ["23503", "insert or update violates a foreign key constraint"],
    1048: ["23502", msg],
    1364: ["23502", msg],
    4025: ["23514", msg],
    1406: ["22001", msg],
    1054: ["42703", msg],
    1146: ["42P01", msg],
    1644: ["P0001", msg], // SIGNAL from a guard trigger: its own message, as PostgreSQL's raise exception
  };
  const hit = err.errno ? map[err.errno] : undefined;
  return { message: hit ? hit[1] : msg, code: hit ? hit[0] : `MARIADB_${err.errno ?? "ERROR"}`, details: hit ? msg : null, hint: null };
}

const ok = (data: unknown, count: number | null = null, status = 200): Result => ({ data, error: null, count, status, statusText: "OK" });
const failed = (error: DbError, status = 400): Result => ({ data: null, error, count: null, status, statusText: "Error" });

// ── Queries ────────────────────────────────────────────────────────────────

const q = (id: string) => "`" + id.replace(/`/g, "``") + "`";
type Cond = { sql: string; params: unknown[] };
type Embed = { rel: string; cols: string[]; local: string; remote: string };

function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

class Query implements PromiseLike<Result> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private columns = "*";
  private returning = false;
  private conds: Cond[] = [];
  private orders: string[] = [];
  private lim: number | null = null;
  private off = 0;
  private one: "single" | "maybe" | null = null;
  private countMode: string | null = null;
  private head = false;
  private payload: Row[] = [];
  private conflict: string[] = [];
  private ignoreDup = false;
  private problem: DbError | null = null;
  private signal: AbortSignal | null = null;
  private meta: TableMeta;

  constructor(private client: MariaClient, private table: string) {
    this.meta = META[table];
    if (!this.meta) this.problem = { message: `relation "public.${table}" does not exist`, code: "42P01", details: null, hint: null };
    else this.conflict = this.meta.pk;
  }

  private udt(col: string): string | null {
    const t = this.meta?.cols[col];
    if (!t && !this.problem) this.problem = { message: `column ${this.table}.${col} does not exist`, code: "42703", details: null, hint: null };
    return t ?? null;
  }
  private cond(col: string, build: (c: string, conv: (v: unknown) => unknown) => Cond | string): this {
    const udt = this.udt(col);
    if (!udt) return this;
    try {
      const r = build(q(col), (v) => toDb(udt, v));
      this.conds.push(typeof r === "string" ? { sql: r, params: [] } : r);
    } catch (e) { this.problem ??= toDbError(e); }
    return this;
  }

  // shape
  select(columns = "*", opts?: { count?: string; head?: boolean }) {
    if (this.op === "select") {
      this.columns = columns;
      if (opts?.count) this.countMode = opts.count;
      if (opts?.head) this.head = true;
    } else {
      this.returning = true;
      this.columns = columns;
    }
    return this;
  }
  insert(values: Row | Row[]) { this.op = "insert"; this.payload = Array.isArray(values) ? values : [values]; return this; }
  update(values: Row) { this.op = "update"; this.payload = [values]; return this; }
  delete() { this.op = "delete"; return this; }
  upsert(values: Row | Row[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.op = "upsert";
    this.payload = Array.isArray(values) ? values : [values];
    if (opts?.onConflict) this.conflict = opts.onConflict.split(",").map((s) => s.trim());
    this.ignoreDup = !!opts?.ignoreDuplicates;
    return this;
  }

  // filters (PostgREST semantics: a comparison with NULL matches nothing)
  eq(col: string, v: unknown) { return this.cond(col, (c, cv) => ({ sql: `${c} = ?`, params: [cv(v)] })); }
  neq(col: string, v: unknown) { return this.cond(col, (c, cv) => ({ sql: `${c} <> ?`, params: [cv(v)] })); }
  gt(col: string, v: unknown) { return this.cond(col, (c, cv) => ({ sql: `${c} > ?`, params: [cv(v)] })); }
  gte(col: string, v: unknown) { return this.cond(col, (c, cv) => ({ sql: `${c} >= ?`, params: [cv(v)] })); }
  lt(col: string, v: unknown) { return this.cond(col, (c, cv) => ({ sql: `${c} < ?`, params: [cv(v)] })); }
  lte(col: string, v: unknown) { return this.cond(col, (c, cv) => ({ sql: `${c} <= ?`, params: [cv(v)] })); }
  like(col: string, pattern: string) { return this.cond(col, (c) => ({ sql: `${c} LIKE ?`, params: [pattern] })); }
  ilike(col: string, pattern: string) { return this.cond(col, (c) => ({ sql: `LOWER(${c}) LIKE LOWER(?)`, params: [pattern] })); }
  is(col: string, v: null | boolean) {
    return this.cond(col, (c) => v === null ? `${c} IS NULL` : v ? `${c} IS TRUE` : `${c} IS FALSE`);
  }
  in(col: string, vs: unknown[]) {
    return this.cond(col, (c, cv) => vs.length ? { sql: `${c} IN (${vs.map(() => "?").join(", ")})`, params: vs.map(cv) } : "FALSE");
  }
  not(col: string, op: string, v: unknown) {
    const before = this.conds.length;
    this.filter(col, op, v);
    if (this.conds.length > before) {
      const c = this.conds.pop()!;
      this.conds.push({ sql: `NOT (${c.sql})`, params: c.params });
    }
    return this;
  }
  match(obj: Row) { for (const [k, v] of Object.entries(obj)) this.eq(k, v); return this; }
  filter(col: string, op: string, v: unknown) {
    switch (op) {
      case "eq": case "neq": case "gt": case "gte": case "lt": case "lte": return this[op](col, v);
      case "like": return this.like(col, String(v));
      case "ilike": return this.ilike(col, String(v));
      case "is": return this.is(col, v === null || v === "null" ? null : v === true || v === "true");
      case "in": {
        const list = Array.isArray(v) ? v : String(v).replace(/^\(|\)$/g, "").split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
        return this.in(col, list);
      }
    }
    this.problem ??= { message: `filter "${op}" isn't supported on MariaDB`, code: "PGRST100", details: null, hint: null };
    return this;
  }
  or(_filters: string) {
    this.problem ??= { message: "or() isn't supported on MariaDB", code: "PGRST100", details: null, hint: null };
    return this;
  }

  // modifiers
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
    if (!this.udt(col)) return this;
    const asc = opts?.ascending !== false;
    const nullsFirst = opts?.nullsFirst ?? !asc; // PostgreSQL: ASC puts NULLs last, DESC first
    this.orders.push(`(${q(col)} IS NULL) ${nullsFirst ? "DESC" : "ASC"}`, `${q(col)} ${asc ? "ASC" : "DESC"}`);
    return this;
  }
  limit(n: number) { this.lim = n; return this; }
  range(from: number, to: number) { this.off = from; this.lim = to - from + 1; return this; }
  single() { this.one = "single"; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  abortSignal(s: AbortSignal) { this.signal = s; return this; }
  returns() { return this; }
  throwOnError() { return this; }

  then<A = Result, B = never>(res?: ((v: Result) => A | PromiseLike<A>) | null, rej?: ((e: unknown) => B | PromiseLike<B>) | null) {
    let p = this.run();
    if (this.signal) {
      const s = this.signal;
      p = Promise.race([p, new Promise<Result>((r) => {
        const stop = () => r(failed({ message: "The query was aborted", code: "ABORT", details: null, hint: null }, 0));
        if (s.aborted) stop(); else s.addEventListener("abort", stop, { once: true });
      })]);
    }
    return p.then(res, rej);
  }

  // ── running ──
  private where(): Cond {
    if (!this.conds.length) return { sql: "", params: [] };
    return { sql: " WHERE " + this.conds.map((c) => `(${c.sql})`).join(" AND "), params: this.conds.flatMap((c) => c.params) };
  }

  private parseColumns(): { cols: string[]; embeds: Embed[] } {
    const cols: string[] = [], embeds: Embed[] = [];
    for (const part of splitTop(this.columns || "*")) {
      if (part === "*") { cols.push(...Object.keys(this.meta.cols)); continue; }
      const m = part.match(/^(\w+)\s*\((.*)\)$/s);
      if (m) {
        const rel = m[1];
        const link = Object.entries(this.meta.fks).find(([, [t]]) => t === rel);
        const relMeta = META[rel];
        if (!link || !relMeta) throw new DbFail("PGRST200", `Could not find a relationship between '${this.table}' and '${rel}'`);
        const inner = splitTop(m[2]).flatMap((c) => c === "*" ? Object.keys(relMeta.cols) : [c]);
        for (const c of inner) if (!relMeta.cols[c]) throw new DbFail("42703", `column ${rel}.${c} does not exist`);
        embeds.push({ rel, cols: inner, local: link[0], remote: link[1][1] });
        continue;
      }
      if (!/^\w+$/.test(part)) throw new DbFail("PGRST100", `"${part}" isn't supported in select on MariaDB`);
      if (!this.meta.cols[part]) throw new DbFail("42703", `column ${this.table}.${part} does not exist`);
      cols.push(part);
    }
    return { cols: [...new Set(cols)], embeds };
  }

  private shape(raw: Row, cols: string[], meta = this.meta): Row {
    const out: Row = {};
    for (const c of cols) out[c] = fromDb(meta.cols[c], raw[c]);
    return out;
  }

  /** Reads rows (selected columns + embeds) matching a WHERE. */
  private async read(conn: Conn, where: Cond, tail = ""): Promise<Row[]> {
    const { cols, embeds } = this.parseColumns();
    const need = [...new Set([...cols, ...embeds.map((e) => e.local)])];
    const [raw] = await conn.query(`SELECT ${need.map(q).join(", ")} FROM ${q(this.table)}${where.sql}${tail}`, where.params);
    const rows = (raw as Row[]).map((r) => ({ raw: r, row: this.shape(r, cols) }));
    for (const e of embeds) {
      const keys = [...new Set(rows.map((r) => r.raw[e.local]).filter((v) => v !== null && v !== undefined))];
      const relMeta = META[e.rel];
      const found = new Map<string, Row>();
      if (keys.length) {
        const pick = [...new Set([...e.cols, e.remote])];
        const [rel] = await conn.query(`SELECT ${pick.map(q).join(", ")} FROM ${q(e.rel)} WHERE ${q(e.remote)} IN (${keys.map(() => "?").join(", ")})`, keys);
        for (const r of rel as Row[]) found.set(String(r[e.remote]), this.shape(r, e.cols, relMeta));
      }
      for (const r of rows) r.row[e.rel] = r.raw[e.local] == null ? null : found.get(String(r.raw[e.local])) ?? null;
    }
    return rows.map((r) => r.row);
  }

  private finish(rows: Row[] | null, count: number | null = null): Result {
    if (rows === null) return ok(null, count, 204);
    if (this.one) {
      if (rows.length === 1) return ok(rows[0], count);
      if (rows.length === 0 && this.one === "maybe") return ok(null, count);
      return failed({ message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116", details: `The result contains ${rows.length} rows`, hint: null }, 406);
    }
    return ok(rows, count, this.op === "insert" || this.op === "upsert" ? 201 : 200);
  }

  private pkWhere(keys: unknown[][]): Cond {
    const pk = this.meta.pk;
    if (!keys.length) return { sql: " WHERE FALSE", params: [] };
    if (pk.length === 1) return { sql: ` WHERE ${q(pk[0])} IN (${keys.map(() => "?").join(", ")})`, params: keys.map((k) => k[0]) };
    return { sql: ` WHERE (${pk.map(q).join(", ")}) IN (${keys.map(() => `(${pk.map(() => "?").join(", ")})`).join(", ")})`, params: keys.flat() };
  }

  /** Re-reads rows by primary key, in the order given. */
  private async readBack(conn: Conn, keys: unknown[][]): Promise<Row[]> {
    if (!keys.length) return [];
    const pk = this.meta.pk;
    const extra = pk.filter((c) => !this.parseColumns().cols.includes(c));
    const saved = this.columns;
    if (extra.length) this.columns = `${this.columns}, ${extra.join(", ")}`;
    const rows = await this.read(conn, this.pkWhere(keys));
    this.columns = saved;
    const id = (vals: unknown[]) => JSON.stringify(vals.map((v) => String(v)));
    const by = new Map(rows.map((r) => [id(pk.map((c) => toDb(this.meta.cols[c], r[c]))), r]));
    return keys.map((k) => by.get(id(k))).filter((r): r is Row => !!r).map((r) => {
      for (const c of extra) delete r[c];
      return r;
    });
  }

  private values(row: Row): [string[], unknown[]] {
    const cols: string[] = [], vals: unknown[] = [];
    for (const [k, v] of Object.entries(row)) {
      if (v === undefined) continue;
      const udt = this.meta.cols[k];
      if (!udt) throw new DbFail("PGRST204", `Could not find the '${k}' column of '${this.table}' in the schema cache`);
      cols.push(k);
      vals.push(toDb(udt, v));
    }
    return [cols, vals];
  }

  private async insertOne(conn: Conn, row: Row): Promise<unknown[]> {
    const r = { ...row };
    for (const c of this.meta.uuid) if (r[c] === undefined || r[c] === null) r[c] = crypto.randomUUID();
    const [cols, vals] = this.values(r);
    const sql = cols.length
      ? `INSERT INTO ${q(this.table)} (${cols.map(q).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`
      : `INSERT INTO ${q(this.table)} () VALUES ()`;
    const [res] = await conn.query(sql, vals);
    return this.meta.pk.map((c) => c === this.meta.auto && (r[c] === undefined || r[c] === null)
      ? String((res as { insertId: number | string }).insertId)
      : toDb(this.meta.cols[c], r[c]));
  }

  private async run(): Promise<Result> {
    if (this.problem) return failed(this.problem);
    if (this.op === "select") {
      try {
        const conn = await this.client.pool();
        const w = this.where();
        let count: number | null = null;
        if (this.countMode && this.countMode !== "none") {
          const [r] = await conn.query(`SELECT COUNT(*) AS n FROM ${q(this.table)}${w.sql}`, w.params);
          count = Number((r as Row[])[0].n);
          if (this.head) return ok(null, count);
        }
        let tail = this.orders.length ? ` ORDER BY ${this.orders.join(", ")}` : "";
        if (this.lim !== null || this.off) tail += ` LIMIT ${this.lim ?? "18446744073709551615"} OFFSET ${this.off}`;
        return this.finish(await this.read(conn, w, tail), count);
      } catch (e) {
        return failed(toDbError(e));
      }
    }
    return await this.client.write(async (conn) => {
      const w = this.where();
      if (this.op === "insert") {
        const keys: unknown[][] = [];
        for (const row of this.payload) keys.push(await this.insertOne(conn, row));
        return this.returning ? this.finish(await this.readBack(conn, keys)) : this.finish(null);
      }
      if (this.op === "upsert") {
        const keys: unknown[][] = [];
        for (const row of this.payload) {
          const match = this.conflict.every((c) => row[c] !== undefined && row[c] !== null);
          let existing: unknown[] | null = null;
          if (match) {
            const params = this.conflict.map((c) => toDb(this.meta.cols[c], row[c]));
            const [found] = await conn.query(
              `SELECT ${this.meta.pk.map(q).join(", ")} FROM ${q(this.table)} WHERE ${this.conflict.map((c) => `${q(c)} = ?`).join(" AND ")} LIMIT 1 FOR UPDATE`,
              params,
            );
            const f = (found as Row[])[0];
            if (f) existing = this.meta.pk.map((c) => toDb(this.meta.cols[c], fromDb(this.meta.cols[c], f[c])));
          }
          if (existing) {
            if (this.ignoreDup) continue; // ON CONFLICT DO NOTHING: not returned, no triggers
            const [cols, vals] = this.values(row);
            if (cols.length) {
              await conn.query(`UPDATE ${q(this.table)} SET ${cols.map((c) => `${q(c)} = ?`).join(", ")}${this.pkWhere([existing]).sql}`,
                [...vals, ...this.pkWhere([existing]).params]);
            }
            const now = this.meta.pk.map((c) => row[c] !== undefined ? toDb(this.meta.cols[c], row[c]) : existing![this.meta.pk.indexOf(c)]);
            keys.push(now);
          } else {
            keys.push(await this.insertOne(conn, row));
          }
        }
        return this.returning ? this.finish(await this.readBack(conn, keys)) : this.finish(null);
      }
      if (this.op === "update") {
        const [cols, vals] = this.values(this.payload[0] ?? {});
        if (!cols.length) return this.returning ? this.finish(await this.read(conn, w)) : this.finish(null);
        const set = cols.map((c) => `${q(c)} = ?`).join(", ");
        if (!this.returning) {
          await conn.query(`UPDATE ${q(this.table)} SET ${set}${w.sql}`, [...vals, ...w.params]);
          return this.finish(null);
        }
        const [found] = await conn.query(`SELECT ${this.meta.pk.map(q).join(", ")} FROM ${q(this.table)}${w.sql} FOR UPDATE`, w.params);
        const keys = (found as Row[]).map((f) => this.meta.pk.map((c) => toDb(this.meta.cols[c], fromDb(this.meta.cols[c], f[c]))));
        if (keys.length) {
          const pw = this.pkWhere(keys);
          await conn.query(`UPDATE ${q(this.table)} SET ${set}${pw.sql}`, [...vals, ...pw.params]);
        }
        // A changed key is read back by its new value.
        const after = keys.map((k) => this.meta.pk.map((c, i) => cols.includes(c) ? vals[cols.indexOf(c)] : k[i]));
        return this.finish(await this.readBack(conn, after));
      }
      // delete
      if (!this.returning) {
        await conn.query(`DELETE FROM ${q(this.table)}${w.sql}`, w.params);
        return this.finish(null);
      }
      const rows = await this.read(conn, w, " FOR UPDATE");
      const [found] = await conn.query(`SELECT ${this.meta.pk.map(q).join(", ")} FROM ${q(this.table)}${w.sql}`, w.params);
      const keys = (found as Row[]).map((f) => this.meta.pk.map((c) => toDb(this.meta.cols[c], fromDb(this.meta.cols[c], f[c]))));
      if (keys.length) {
        const pw = this.pkWhere(keys);
        await conn.query(`DELETE FROM ${q(this.table)}${pw.sql}`, pw.params);
      }
      return this.finish(rows);
    });
  }
}

// ── Client ─────────────────────────────────────────────────────────────────

type Conn = { query: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]> };
type PoolConn = Conn & { beginTransaction(): Promise<void>; commit(): Promise<void>; rollback(): Promise<void>; release(): void };

const CONTEXT_VARS: [string, string][] = [
  ["@hpf_actor_id", "x-hpf-actor-id"],
  ["@hpf_actor_role", "x-hpf-actor-role"],
  ["@hpf_actor_kind", "x-hpf-actor-kind"],
  ["@hpf_request_id", "x-hpf-request-id"],
  ["@hpf_route", "x-hpf-route"],
];

export class MariaClient {
  private poolP: Promise<Any> | null = null;
  auth: Any;
  storage: Any;

  constructor(private opts: MariaOptions) {
    const notYet = (what: string) => new Proxy({}, {
      get: () => () => Promise.resolve(failed({ message: `${what} isn't on MariaDB yet (phase 3)`, code: "PHASE3", details: null, hint: null }, 501)),
    });
    this.auth = opts.passthrough?.auth ?? new Proxy({}, { get: (_t, k) => k === "admin" ? notYet("Sign-in") : notYet("Sign-in")[k as never] });
    this.storage = opts.passthrough?.storage ?? { from: () => notYet("File storage") };
  }

  /** Sign-in and files on this server (local_auth.ts, local_storage.ts), in place of Supabase's. */
  useAuth(a: unknown) {
    if (a) this.auth = a;
  }
  useStorage(s: unknown) {
    if (s) this.storage = s;
  }

  /** The connection pool, made on first use. UTC, strict, exact numbers and dates as text. */
  pool(): Promise<Any> {
    this.poolP ??= (async () => {
      // A variable specifier: the Supabase bundle never pulls in the MariaDB driver.
      const spec = "mysql2/promise";
      const mysql = (await import(spec)).default;
      const pool = mysql.createPool({
        uri: this.opts.url,
        connectionLimit: this.opts.poolSize ?? 8,
        charset: "UTF8MB4_BIN",
        timezone: "Z",
        dateStrings: true,
        supportBigNumbers: true,
        bigNumberStrings: true,
        decimalNumbers: false,
        jsonStrings: true,
      });
      pool.on("connection", (c: Any) => {
        c.query("SET time_zone = '+00:00', sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
      });
      return pool;
    })();
    return this.poolP;
  }

  from(table: string) {
    return new Query(this, table);
  }

  /** One write, in its own transaction, with who-did-it set for the change history. */
  async write(fn: (conn: Conn) => Promise<Result>): Promise<Result> {
    let conn: PoolConn | null = null;
    try {
      conn = await (await this.pool()).getConnection() as PoolConn;
      const ctx = this.opts.context?.() ?? null;
      await conn.query(`SET ${CONTEXT_VARS.map(([v]) => `${v} = ?`).join(", ")}`, CONTEXT_VARS.map(([, h]) => ctx?.[h] ?? null));
      await conn.beginTransaction();
      const res = await fn(conn);
      if (res.error) await conn.rollback(); else await conn.commit();
      return res;
    } catch (e) {
      try { await conn?.rollback(); } catch { /* the connection may be gone */ }
      return failed(toDbError(e));
    } finally {
      conn?.release();
    }
  }

  /** The database functions the API calls (on Supabase: SQL functions and Vault). */
  async rpc(name: string, args: Row = {}): Promise<Result> {
    try {
      if (name === "notify_cron_secret_ok") {
        const want = this.opts.cronSecret ?? "";
        const got = String(args.candidate ?? "");
        let diff = want.length === got.length && want.length > 0 ? 0 : 1;
        for (let i = 0; i < Math.min(want.length, got.length); i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
        return ok(diff === 0);
      }
      if (name === "kobo_token_get") {
        const [rows] = await (await this.pool()).query("SELECT `value` FROM `app_secrets` WHERE `name` = 'kobo_api_token'");
        const v = (rows as Row[])[0]?.value;
        return ok(v ? await this.decrypt(String(v)) : null);
      }
      if (name === "kobo_token_set") {
        const v = await this.encrypt(String(args.token ?? ""));
        await (await this.pool()).query(
          "INSERT INTO `app_secrets` (`name`, `value`) VALUES ('kobo_api_token', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), `updated_at` = CURRENT_TIMESTAMP(6)",
          [v],
        );
        return ok(null);
      }
      return failed({ message: `Could not find the function public.${name}`, code: "PGRST202", details: null, hint: null }, 404);
    } catch (e) {
      return failed(toDbError(e));
    }
  }

  private key(): Promise<CryptoKey> {
    const b64 = this.opts.secretsKey;
    if (!b64) throw new DbFail("HPF_SECRETS_KEY", "HPF_SECRETS_KEY isn't set: secrets can't be stored or read");
    const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    if (raw.length !== 32) throw new DbFail("HPF_SECRETS_KEY", "HPF_SECRETS_KEY must be 32 bytes, base64");
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  }
  private async encrypt(text: string): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await this.key(), new TextEncoder().encode(text)));
    const all = new Uint8Array(iv.length + ct.length);
    all.set(iv);
    all.set(ct, iv.length);
    return "v1:" + btoa(String.fromCharCode(...all));
  }
  private async decrypt(stored: string): Promise<string> {
    if (!stored.startsWith("v1:")) throw new DbFail("HPF_SECRETS_KEY", "unknown secret format");
    const all = Uint8Array.from(atob(stored.slice(3)), (c) => c.charCodeAt(0));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(0, 12) }, await this.key(), all.slice(12));
    return new TextDecoder().decode(pt);
  }

  async close() {
    if (this.poolP) await (await this.poolP).end();
    this.poolP = null;
  }
}

export function createMariaClient(opts: MariaOptions): MariaClient {
  return new MariaClient(opts);
}
