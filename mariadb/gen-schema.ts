// Builds mariadb/schema.sql (MariaDB 10.11) from mariadb/catalog.json, the
// live PostgreSQL structure. Run from the repository root:
//   deno run --allow-read --allow-write mariadb/gen-schema.ts [--out file]
// schema.sql is generated: change this file (or the PostgreSQL migrations,
// then refresh catalog.json), never schema.sql by hand.

export type Col = {
  t: string; c: string; pos: number; type: string; udt: string; null: "YES" | "NO";
  def: string | null; len: number | null; prec: number | null; scale: number | null; ident: "YES" | "NO";
};
export type Con = { t: string; name: string; type: "p" | "u" | "f" | "c"; def: string };
export type Idx = { t: string; name: string; def: string };
export type Trig = { t: string; name: string; when: string; ev: string; act: string };
export type Catalog = { columns: Col[]; cons: Con[]; idx: Idx[]; triggers: Trig[]; funcs: { name: string; lang: string }[] };

/** Stands in for Supabase's auth.users, which profiles.id points at. */
export const AUTH_TABLE = "auth_users";
/** Text columns that are keys or indexed become VARCHAR of this length. */
export const KEY_CHARS = 255;
/** Columns whose values never go into the change history (as in capture_change). */
export const SECRET = /(^pin_|_hash$|_salt$|token|secret)/;

const q = (id: string) => "`" + id + "`";
const sqlStr = (s: string) => "'" + s.replace(/\\/g, "\\\\").replace(/'/g, "''") + "'";

/** Splits on `sep` outside parentheses, brackets and quotes. */
export function splitTop(s: string, sep = ","): string[] {
  const out: string[] = [];
  let depth = 0, quote = false, cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === "'") quote = false;
      continue;
    }
    if (ch === "'") quote = true;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    if (ch === sep && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** "(a, \"b\")" → ["a", "b"] */
export function colList(s: string): string[] {
  const m = s.match(/\(([^()]*)\)/);
  if (!m) throw new Error(`no column list in ${s}`);
  return m[1].split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
}

/** Doubles backslashes inside '…' literals: MariaDB reads them as escapes, PostgreSQL doesn't. */
function escapeLiterals(s: string): string {
  return s.replace(/'((?:[^']|'')*)'/g, (_m, body: string) => "'" + body.replace(/\\/g, "\\\\") + "'");
}

/** Backticks the table's column names outside '…' literals. */
function quoteCols(s: string, cols: string[]): string {
  if (!cols.length) return s;
  const re = new RegExp(`(?<![\\w\`.])(${cols.map((c) => c.replace(/\W/g, "")).join("|")})(?![\\w\`(])`, "g");
  return s.split(/('(?:[^']|'')*')/).map((part, i) => i % 2 ? part : part.replace(re, "`$1`")).join("");
}

/** A PostgreSQL boolean expression (CHECK or index WHERE) in MariaDB. */
export function expr(pg: string, cols: string[] = []): string {
  let s = pg;
  s = s.replace(/::(text|numeric|integer|bigint|smallint|jsonb|json|date|boolean|timestamp with time zone)(\[\])?/g, "");
  s = s.replace(/\(?(\w+) = ANY \(ARRAY\[([^\]]*)\]\)\)?/g, (_m, c, list) => `(${c} IN (${list}))`);
  s = s.replace(/\(?(\w+) <@ ARRAY\[([^\]]*)\]\)?/g, (_m, c, list) => `(JSON_CONTAINS(JSON_ARRAY(${list}), ${c}))`);
  s = s.replace(/(\w+) ~ '/g, "$1 REGEXP '");
  s = s.replace(/\bbtrim\(/g, "TRIM(").replace(/\blength\(/g, "CHAR_LENGTH(")
    .replace(/\bcardinality\(/g, "JSON_LENGTH(").replace(/\blower\(/g, "LOWER(");
  s = s.replace(/"(\w+)"/g, "`$1`");
  if (/::|ARRAY\[|ANY \(| ~ /.test(s)) throw new Error(`can't convert expression: ${pg}`);
  return escapeLiterals(quoteCols(s, cols));
}

/** A column default in MariaDB, or "AUTO" for a sequence / identity. */
export function defaultOf(c: Col): string | null {
  if (c.ident === "YES") return "AUTO";
  const d = c.def;
  if (d == null) return null;
  if (d.startsWith("nextval(")) return "AUTO";
  if (d === "now()") return "CURRENT_TIMESTAMP(6)";
  if (d === "CURRENT_DATE") return "(CURRENT_DATE)";
  if (d === "gen_random_uuid()") return "(UUID())";
  if (d === "true") return "1";
  if (d === "false") return "0";
  if (/^-?\d+(\.\d+)?$/.test(d)) return d;
  let m = d.match(/^\(now\(\) \+ '(.+)'::interval\)$/);
  if (m) {
    const iv = m[1];
    const hms = iv.match(/^(\d+):(\d+):(\d+)$/);
    if (hms) return `(CURRENT_TIMESTAMP(6) + INTERVAL ${+hms[1] * 3600 + +hms[2] * 60 + +hms[3]} SECOND)`;
    const n = iv.match(/^(\d+) (day|days|hour|hours|minute|minutes)$/);
    if (n) return `(CURRENT_TIMESTAMP(6) + INTERVAL ${n[1]} ${n[2].replace(/s$/, "").toUpperCase()})`;
    throw new Error(`interval default ${d}`);
  }
  m = d.match(/^'((?:[^']|'')*)'::text\[\]$/);
  if (m) {
    const body = m[1].replace(/''/g, "'");
    const items = body === "{}" ? [] : body.replace(/^\{|\}$/g, "").split(",");
    return sqlStr(JSON.stringify(items));
  }
  m = d.match(/^'((?:[^']|'')*)'::(text|jsonb|json|character varying)$/);
  if (m) return sqlStr(m[1].replace(/''/g, "'"));
  throw new Error(`unknown default ${c.t}.${c.c}: ${d}`);
}

export function mariaType(c: Col, keyish: boolean): string {
  switch (c.udt) {
    case "text":
    case "varchar":
      return keyish ? `VARCHAR(${KEY_CHARS})` : "MEDIUMTEXT";
    case "uuid": return "UUID";
    case "timestamptz": return "DATETIME(6)";
    case "date": return "DATE";
    case "int2": return "SMALLINT";
    case "int4": return "INT";
    case "int8": return "BIGINT";
    case "bool": return "BOOLEAN";
    case "numeric": return c.prec != null ? `DECIMAL(${c.prec},${c.scale ?? 0})` : "DECIMAL(38,10)";
    case "jsonb":
    case "json":
    case "_text": return "JSON";
    default: throw new Error(`unknown type ${c.t}.${c.c}: ${c.udt}`);
  }
}

type ParsedIdx = { name: string; table: string; unique: boolean; parts: string[]; where: string | null };

export function parseIndex(i: Idx): ParsedIdx {
  const m = i.def.match(/^CREATE (UNIQUE )?INDEX (\S+) ON public\.(\S+) USING btree /);
  if (!m) throw new Error(`index ${i.def}`);
  let rest = i.def.slice(m[0].length);
  // balanced (...) then optional WHERE
  let depth = 0, end = -1;
  for (let k = 0; k < rest.length; k++) {
    if (rest[k] === "(") depth++;
    else if (rest[k] === ")") { depth--; if (depth === 0) { end = k; break; } }
  }
  const inner = rest.slice(1, end);
  rest = rest.slice(end + 1).trim();
  const where = rest.startsWith("WHERE ") ? rest.slice(6) : null;
  return { name: m[2], table: m[3].replace(/"/g, ""), unique: !!m[1], parts: splitTop(inner), where };
}

/** A name of at most 64 characters (MariaDB's limit), kept unique by a short hash. */
function shortName(s: string, max = 64): string {
  if (s.length <= max) return s;
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return s.slice(0, max - 7) + "_" + h.toString(36).slice(0, 6);
}

type GenCol = { name: string; type: string; expr: string };

export type Table = {
  name: string;
  cols: Col[];
  gen: GenCol[];
  pk: string[];
  keys: { name: string; unique: boolean; cols: string[] }[];
  checks: { name: string; expr: string }[];
  /** CHECKs MariaDB refuses beside a cascading foreign key: enforced by triggers instead. */
  checkTriggers: { name: string; expr: string }[];
};

export function plan(cat: Catalog) {
  const tables = new Map<string, Table>();
  for (const c of cat.columns) {
    if (!tables.has(c.t)) tables.set(c.t, { name: c.t, cols: [], gen: [], pk: [], keys: [], checks: [], checkTriggers: [] });
    tables.get(c.t)!.cols.push(c);
  }
  for (const t of tables.values()) t.cols.sort((a, b) => a.pos - b.pos);

  const keyish = new Set<string>(); // "table.col"
  const fks: { table: string; name: string; sql: string }[] = [];
  // MariaDB runs no triggers for rows a foreign key's ON DELETE changes, so where the
  // changed table keeps a history, the delete is done by a trigger on the parent instead.
  const history = new Set(cat.triggers.filter((tr) => tr.act.includes("capture_change")).map((tr) => tr.t));
  const deleteLinks: { parent: string; refCol: string; child: string; col: string; action: "CASCADE" | "SET NULL" }[] = [];
  const conNames = new Set(cat.cons.map((c) => c.t + "." + c.name));
  const fkNames = new Set<string>();
  const fkCols: { table: string; name: string; cols: string[] }[] = [];

  // Columns a foreign key changes by itself (ON … CASCADE / SET NULL).
  const cascaded = new Set<string>();
  for (const con of cat.cons) {
    if (con.type !== "f" || !/ON (UPDATE|DELETE) (CASCADE|SET NULL|SET DEFAULT)/.test(con.def)) continue;
    for (const c of colList(con.def)) cascaded.add(`${con.t}.${c}`);
  }

  for (const con of cat.cons) {
    const t = tables.get(con.t)!;
    if (con.type === "p") {
      t.pk = colList(con.def);
      t.pk.forEach((c) => keyish.add(`${con.t}.${c}`));
    } else if (con.type === "u") {
      const cols = colList(con.def);
      t.keys.push({ name: shortName(con.name), unique: true, cols });
      cols.forEach((c) => keyish.add(`${con.t}.${c}`));
    } else if (con.type === "c") {
      const e = expr(con.def.replace(/^CHECK /, ""), t.cols.map((c) => c.c));
      const viaTrigger = t.cols.some((c) => cascaded.has(`${t.name}.${c.c}`) && e.includes("`" + c.c + "`"));
      (viaTrigger ? t.checkTriggers : t.checks).push({ name: shortName(con.name), expr: e });
    } else if (con.type === "f") {
      const m = con.def.match(/^FOREIGN KEY \(([^)]*)\) REFERENCES (?:(\w+)\.)?"?(\w+)"?\(([^)]*)\)(.*)$/);
      if (!m) throw new Error(`fk ${con.def}`);
      const local = m[1].split(",").map((s) => s.trim().replace(/"/g, ""));
      const schema = m[2] ?? "public";
      const refTable = schema === "auth" && m[3] === "users" ? AUTH_TABLE : m[3];
      if (schema !== "public" && refTable !== AUTH_TABLE) throw new Error(`fk to ${schema}.${m[3]}`);
      const refCols = m[4].split(",").map((s) => s.trim().replace(/"/g, ""));
      let tail = m[5].replace(/\s*(DEFERRABLE|NOT DEFERRABLE|INITIALLY DEFERRED|INITIALLY IMMEDIATE|MATCH SIMPLE)\s*/g, " ").trim();
      const onDelete = tail.match(/ON DELETE (CASCADE|SET NULL)/);
      if (onDelete && history.has(con.t) && refTable !== con.t && local.length === 1) {
        deleteLinks.push({ parent: refTable, refCol: refCols[0], child: con.t, col: local[0], action: onDelete[1] as "CASCADE" | "SET NULL" });
        tail = tail.replace(onDelete[0], "").replace(/\s+/g, " ").trim(); // the key still refuses orphans
      }
      if (tail && !/^(ON (DELETE|UPDATE) (CASCADE|SET NULL|RESTRICT|NO ACTION|SET DEFAULT)\s*)+$/.test(tail)) {
        throw new Error(`fk tail ${con.def}`);
      }
      local.forEach((c) => keyish.add(`${con.t}.${c}`));
      refCols.forEach((c) => keyish.add(`${refTable}.${c}`));
      let name = shortName(con.name);
      while (fkNames.has(name)) name = shortName(name + "_2");
      fkNames.add(name);
      fkCols.push({ table: con.t, name, cols: local });
      fks.push({
        table: con.t,
        name,
        sql: `ALTER TABLE ${q(con.t)} ADD CONSTRAINT ${q(name)} FOREIGN KEY (${local.map(q).join(", ")}) ` +
          `REFERENCES ${q(refTable)} (${refCols.map(q).join(", ")})${tail ? " " + tail : ""};`,
      });
    }
  }

  for (const i of cat.idx) {
    if (conNames.has(i.t + "." + i.name)) continue; // backs a PRIMARY KEY / UNIQUE constraint
    const p = parseIndex(i);
    const t = tables.get(p.table)!;
    const cols: string[] = [];
    for (const part of p.parts) {
      let m = part.match(/^"?(\w+)"?(?: (ASC|DESC))?$/);
      if (m) {
        cols.push(m[2] === "DESC" ? `${m[1]} DESC` : m[1]);
        keyish.add(`${p.table}.${m[1]}`);
        continue;
      }
      m = part.match(/^lower\("?(\w+)"?\)$/);
      if (m) {
        const g = `_lower_${m[1]}`;
        if (!t.gen.some((x) => x.name === g)) t.gen.push({ name: g, type: `VARCHAR(${KEY_CHARS})`, expr: `LOWER(${q(m[1])})` });
        keyish.add(`${p.table}.${m[1]}`);
        cols.push(g);
        continue;
      }
      if (part === "(true)") continue;
      throw new Error(`index part ${part} in ${i.def}`);
    }
    if (p.unique && p.where) {
      // MariaDB has no partial indexes. A row outside the WHERE gets NULL in
      // this column, and NULLs never clash in a UNIQUE key — so uniqueness
      // only applies where PostgreSQL applied it.
      const g = shortName(`_open_${p.name}`);
      t.gen.push({ name: g, type: "TINYINT", expr: `IF(${expr(p.where, t.cols.map((c) => c.c))}, 1, NULL)` });
      cols.push(g);
    }
    if (!cols.length) throw new Error(`empty index ${i.def}`);
    t.keys.push({ name: shortName(p.name), unique: p.unique, cols });
  }

  // InnoDB needs an index starting with a foreign key's columns, and can't
  // use one that holds a generated column; add a plain one where none fits.
  for (const f of fkCols) {
    const t = tables.get(f.table)!;
    const gen = new Set(t.gen.map((g) => g.name));
    // A key over InnoDB's 3,072 bytes becomes a hash key, which can't serve a foreign key.
    const bytes = (cols: string[]) => cols.reduce((n, c) => {
      const col = t.cols.find((x) => x.c === c.split(" ")[0]);
      if (!col) return n + 1;
      const ty = mariaType(col, keyish.has(`${t.name}.${col.c}`));
      const v = ty.match(/^VARCHAR\((\d+)\)/);
      return n + (v ? 4 * +v[1] + 2 : 16);
    }, 0);
    const fits = (cols: string[]) =>
      !cols.some((c) => gen.has(c.split(" ")[0])) && bytes(cols) <= 3072 &&
      f.cols.every((c, k) => cols[k]?.split(" ")[0] === c);
    if (fits(t.pk) || t.keys.some((k) => fits(k.cols))) continue;
    t.keys.push({ name: shortName(`${f.name}_idx`), unique: false, cols: f.cols });
  }

  return { tables, keyish, fks, deleteLinks };
}

function columnSql(c: Col, keyish: boolean): string {
  const type = mariaType(c, keyish);
  const d = defaultOf(c);
  let s = `  ${q(c.c)} ${type}${c.null === "NO" ? " NOT NULL" : " NULL"}`;
  if (d === "AUTO") s += " AUTO_INCREMENT";
  else if (d != null) s += ` DEFAULT ${d}`;
  return s;
}

function keyCols(cols: string[]): string {
  return cols.map((c) => {
    const [name, dir] = c.split(" ");
    return q(name) + (dir ? " " + dir : "");
  }).join(", ");
}

// ── Triggers ───────────────────────────────────────────────────────────────

const fail = (msg: string) => `SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = ${sqlStr(msg)}`;
const changedAny = (cols: string[]) => cols.map((c) => `NOT (NEW.${q(c)} <=> OLD.${q(c)})`).join(" OR ");

/** The PostgreSQL guard functions, one by one (their source is in the migrations). */
function guardTriggers(tableNames: Set<string>): string[] {
  const out: string[] = [];
  const both = (table: string, name: string, del: string, upd: string) => {
    if (!tableNames.has(table)) throw new Error(`guard table ${table} missing`);
    out.push(`CREATE TRIGGER ${q(name + "_d")} BEFORE DELETE ON ${q(table)} FOR EACH ROW\n${del}`);
    out.push(`CREATE TRIGGER ${q(name + "_u")} BEFORE UPDATE ON ${q(table)} FOR EACH ROW\n${upd}`);
  };
  for (const t of ["audit_log", "change_log", "dq_issue_events", "notification_events", "sync_events"]) {
    const body = `${fail(`${t} is append-only`)}`;
    both(t, `${t}_append_only`, body, body);
  }
  both("me_reports", "me_reports_final_guard",
    `IF OLD.status = 'final' THEN ${fail("a final M&E report cannot be changed or deleted")}; END IF`,
    `IF OLD.status = 'final' THEN ${fail("a final M&E report cannot be changed or deleted")}; END IF`);
  both("notifications", "notifications_guard",
    fail("Notifications are kept: they cannot be deleted"),
    `BEGIN
  IF ${changedAny(["id", "recipient_kind", "recipient_id", "kind", "severity", "title", "body", "link", "data", "dedupe_key", "run_id", "created_at"])} THEN
    ${fail("A notification cannot be changed once sent")};
  END IF;
  IF OLD.read_at IS NOT NULL AND NOT (NEW.read_at <=> OLD.read_at) THEN
    ${fail("A notification stays read")};
  END IF;
END`);
  both("staff_scopes", "staff_scopes_guard",
    fail("Scope assignments are kept: end the assignment instead of deleting it"),
    `BEGIN
  IF ${changedAny(["id", "profile_id", "scope_type", "school_id", "note", "created_at", "created_by"])} THEN
    ${fail("A scope assignment cannot be changed: end it and add a new one")};
  END IF;
  IF OLD.ended_at IS NOT NULL AND (${changedAny(["ended_at", "ended_by"])}) THEN
    ${fail("This assignment has already ended")};
  END IF;
END`);
  both("permission_grants", "permission_grants_guard",
    fail("Permission grants are kept: revoke the grant instead of deleting it"),
    `BEGIN
  IF ${changedAny(["id", "profile_id", "permission", "reason", "granted_by", "granted_at"])} THEN
    ${fail("A permission grant cannot be changed: revoke it and grant again")};
  END IF;
  IF OLD.revoked_at IS NOT NULL AND (${changedAny(["revoked_at", "revoked_by", "revoke_reason"])}) THEN
    ${fail("This grant has already been revoked")};
  END IF;
END`);
  return out;
}

/** A column's value as JSON, matching PostgreSQL's to_jsonb() closely. */
function jsonVal(row: "NEW" | "OLD", c: Col): string {
  const v = `${row}.${q(c.c)}`;
  switch (c.udt) {
    case "jsonb":
    case "json":
    case "_text": return `JSON_EXTRACT(${v}, '$')`;
    case "bool": return `IF(${v} IS NULL, NULL, JSON_EXTRACT(IF(${v}, 'true', 'false'), '$'))`;
    case "timestamptz": return `DATE_FORMAT(${v}, '%Y-%m-%dT%H:%i:%s.%f+00:00')`;
    default: return v;
  }
}

/**
 * capture_change() for one table: the change history the portal's history
 * page and Undo read. PostgreSQL does it with one generic function; MariaDB
 * triggers can't look at a row generically, so each table gets its own,
 * written out from the catalog. The API says who acted through session
 * variables (@hpf_actor_id, @hpf_actor_role, @hpf_actor_kind,
 * @hpf_request_id, @hpf_route) — PostgreSQL read them from request headers.
 */
function changeTriggers(t: Table, act: string, tables: Map<string, Table>, events: Set<string>): string[] {
  const m = act.match(/capture_change\('([^']*)', '([^']*)'\)/);
  if (!m) throw new Error(`capture_change args ${act}`);
  const keyCols = (m[1] || "id").split(",");
  const noise = new Set(m[2] ? m[2].split(",") : []);
  const has = (c: string) => t.cols.some((x) => x.c === c);
  const out: string[] = [];

  // Only the events PostgreSQL's trigger fires on: some tables log edits and deletions only.
  for (const op of (["insert", "update", "delete"] as const).filter((o) => events.has(o.toUpperCase()))) {
    const R = op === "delete" ? "OLD" : "NEW";
    const lines: string[] = [];
    lines.push("trg: BEGIN");
    lines.push("  DECLARE diff JSON DEFAULT JSON_ARRAY();");
    lines.push("  DECLARE sid VARCHAR(255) DEFAULT NULL;");
    lines.push("  DECLARE cty VARCHAR(255) DEFAULT NULL;");
    lines.push("  -- The history must never stop the change itself (PostgreSQL: raise warning).");
    lines.push("  DECLARE CONTINUE HANDLER FOR SQLEXCEPTION BEGIN END;");
    lines.push("  IF @hpf_skip_change_log IS NOT NULL THEN LEAVE trg; END IF;");
    if (op === "update") {
      for (const c of [...t.cols].sort((a, b) => a.c < b.c ? -1 : 1)) {
        if (noise.has(c.c)) continue;
        lines.push(`  IF NOT (NEW.${q(c.c)} <=> OLD.${q(c.c)}) THEN SET diff = JSON_ARRAY_APPEND(diff, '$', ${sqlStr(c.c)}); END IF;`);
      }
      lines.push("  IF JSON_LENGTH(diff) = 0 THEN LEAVE trg; END IF; -- only bookkeeping changed");
    }
    // Where it happened: its school and county.
    if (t.name === "schools") lines.push(`  SET sid = ${R}.\`id\`;`);
    else if (has("school_id")) lines.push(`  SET sid = ${R}.\`school_id\`;`);
    const chain: [string, string, string][] = [
      ["class_id", "classes", "school_id"],
      ["assignment_id", "assignments", "school_id"],
      ["register_id", "attendance_registers", "school_id"],
      ["visit_id", "field_reports", "school_id"],
      ["training_id", "trainings", "school_id"],
    ];
    const present = chain.filter(([c, tbl]) => has(c) && tables.has(tbl));
    if (present.length) {
      const branches = present.map(([c, tbl], k) => {
        const sel = tbl === "trainings"
          ? `SELECT x.\`school_id\`, x.\`county\` INTO sid, cty FROM \`trainings\` x WHERE x.\`id\` = ${R}.${q(c)} LIMIT 1;`
          : `SELECT x.\`school_id\` INTO sid FROM ${q(tbl)} x WHERE x.\`id\` = ${R}.${q(c)} LIMIT 1;`;
        return `    ${k === 0 ? "IF" : "ELSEIF"} ${R}.${q(c)} IS NOT NULL THEN ${sel}`;
      });
      lines.push("  IF sid IS NULL THEN");
      lines.push(...branches);
      lines.push("    END IF;");
      lines.push("  END IF;");
    }
    if (t.name === "counties") lines.push(`  SET cty = ${R}.\`name\`;`);
    else if (has("county")) lines.push(`  SET cty = COALESCE(${R}.\`county\`, cty);`);
    lines.push("  IF cty IS NULL AND sid IS NOT NULL THEN SELECT s.`county` INTO cty FROM `schools` s WHERE s.`id` = sid LIMIT 1; END IF;");

    const visible = t.cols.filter((c) => !SECRET.test(c.c));
    const obj = (row: "NEW" | "OLD") => `JSON_OBJECT(${visible.map((c) => `${sqlStr(c.c)}, ${jsonVal(row, c)}`).join(", ")})`;
    const recId = keyCols.length === 1
      ? `${R}.${q(keyCols[0])}`
      : `CONCAT(${keyCols.map((k) => `COALESCE(${R}.${q(k)}, '')`).join(", ':', ")})`;
    lines.push("  INSERT INTO `change_log` (`table_name`, `record_id`, `op`, `changed`, `old_row`, `new_row`,");
    lines.push("    `actor_id`, `actor_role`, `actor_kind`, `request_id`, `route`, `school_id`, `county`)");
    lines.push(`  VALUES (${sqlStr(t.name)}, ${recId}, '${op}', diff,`);
    lines.push(`    ${op === "insert" ? "NULL" : obj("OLD")},`);
    lines.push(`    ${op === "delete" ? "NULL" : obj("NEW")},`);
    lines.push("    NULLIF(@hpf_actor_id, ''), NULLIF(@hpf_actor_role, ''),");
    lines.push("    IF(@hpf_actor_kind IN ('staff', 'learner', 'system'), @hpf_actor_kind, 'database'),");
    lines.push("    NULLIF(@hpf_request_id, ''), NULLIF(LEFT(@hpf_route, 200), ''), sid, cty);");
    lines.push("END");
    out.push(`CREATE TRIGGER ${q(shortName(`${t.name}_history_${op}`))} AFTER ${op.toUpperCase()} ON ${q(t.name)} FOR EACH ROW\n${lines.join("\n")}`);
  }
  return out;
}

// ── Output ─────────────────────────────────────────────────────────────────

export function generate(cat: Catalog): string {
  const { tables, keyish, fks, deleteLinks } = plan(cat);
  const out: string[] = [];
  out.push(`-- GENERATED by mariadb/gen-schema.ts from mariadb/catalog.json. Do not edit.
-- The HPF Digital Learning Portal's database for MariaDB 10.11+.
--
-- How PostgreSQL maps here:
--   text → MEDIUMTEXT, or VARCHAR(${KEY_CHARS}) where it's a key or indexed
--   uuid → UUID, timestamptz → DATETIME(6) in UTC (connect with time_zone '+00:00')
--   jsonb and text[] → JSON, boolean → BOOLEAN, numeric → DECIMAL
--   partial UNIQUE indexes → a hidden (INVISIBLE) generated column that is
--     NULL outside the index's WHERE, added to the key
--   row-level security → none: every request goes through the API, which
--     checks permissions and scope itself
--   capture_change() and the guard functions → triggers per table
-- Tables sort by name; foreign keys come after all tables.

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;
`);

  out.push(`CREATE TABLE ${q(AUTH_TABLE)} (
  \`id\` UUID NOT NULL,
  \`email\` VARCHAR(${KEY_CHARS}) NULL,
  \`encrypted_password\` VARCHAR(255) NULL,
  \`email_confirmed_at\` DATETIME(6) NULL,
  \`last_sign_in_at\` DATETIME(6) NULL,
  \`banned_until\` DATETIME(6) NULL,
  \`raw_app_meta_data\` JSON NULL,
  \`raw_user_meta_data\` JSON NULL,
  \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  \`updated_at\` DATETIME(6) NULL,
  \`deleted_at\` DATETIME(6) NULL,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`auth_users_email_key\` (\`email\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin
  COMMENT='Staff sign-in accounts (was Supabase auth.users); bcrypt password hashes';
`);

  out.push(`CREATE TABLE \`app_secrets\` (
  \`name\` VARCHAR(${KEY_CHARS}) NOT NULL,
  \`value\` MEDIUMTEXT NOT NULL,
  \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (\`name\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin
  COMMENT='Secrets the portal keeps (was Supabase Vault), encrypted by the API with HPF_SECRETS_KEY';
`);

  // Sign-in sessions and emailed links (was Supabase Auth), and what's known of stored files
  // (was Supabase Storage): supabase/functions/api/local_auth.ts and local_storage.ts.
  out.push(`CREATE TABLE \`auth_refresh_tokens\` (
  \`token_hash\` CHAR(64) NOT NULL,
  \`session_id\` UUID NOT NULL,
  \`user_id\` UUID NOT NULL,
  \`parent_hash\` CHAR(64) NULL,
  \`signed_in_at\` BIGINT NOT NULL,
  \`method\` VARCHAR(20) NOT NULL,
  \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  \`revoked_at\` DATETIME(6) NULL,
  PRIMARY KEY (\`token_hash\`),
  KEY \`auth_refresh_tokens_session_idx\` (\`session_id\`, \`revoked_at\`),
  KEY \`auth_refresh_tokens_user_idx\` (\`user_id\`, \`revoked_at\`),
  KEY \`auth_refresh_tokens_parent_idx\` (\`parent_hash\`),
  CONSTRAINT \`auth_refresh_tokens_user_fkey\` FOREIGN KEY (\`user_id\`) REFERENCES ${q(AUTH_TABLE)} (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin
  COMMENT='Sign-in sessions: refresh tokens as SHA-256 hashes, rotated on each use';
`);

  out.push(`CREATE TABLE \`auth_one_time_tokens\` (
  \`token_hash\` CHAR(64) NOT NULL,
  \`user_id\` UUID NOT NULL,
  \`kind\` VARCHAR(20) NOT NULL,
  \`expires_at\` DATETIME(6) NOT NULL,
  \`used_at\` DATETIME(6) NULL,
  \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (\`token_hash\`),
  KEY \`auth_one_time_tokens_user_idx\` (\`user_id\`, \`kind\`, \`created_at\`),
  CONSTRAINT \`auth_one_time_tokens_kind_check\` CHECK (\`kind\` IN ('recovery')),
  CONSTRAINT \`auth_one_time_tokens_user_fkey\` FOREIGN KEY (\`user_id\`) REFERENCES ${q(AUTH_TABLE)} (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin
  COMMENT='Emailed links (set a new password): SHA-256 hashes, once, for an hour';
`);

  out.push(`CREATE TABLE \`storage_objects\` (
  \`bucket\` VARCHAR(64) NOT NULL,
  \`name\` VARCHAR(700) NOT NULL,
  \`content_type\` VARCHAR(255) NOT NULL,
  \`size\` BIGINT NOT NULL,
  \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  \`updated_at\` DATETIME(6) NULL,
  PRIMARY KEY (\`bucket\`, \`name\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin
  COMMENT='Stored files (in HPF_FILES_DIR): their type and size';
`);

  for (const t of [...tables.values()].sort((a, b) => a.name < b.name ? -1 : 1)) {
    const lines: string[] = [];
    for (const c of t.cols) lines.push(columnSql(c, keyish.has(`${t.name}.${c.c}`)));
    for (const g of t.gen) lines.push(`  ${q(g.name)} ${g.type} AS (${g.expr}) VIRTUAL INVISIBLE`);
    if (t.pk.length) lines.push(`  PRIMARY KEY (${keyCols(t.pk)})`);
    for (const k of t.keys.sort((a, b) => a.name < b.name ? -1 : 1)) {
      lines.push(`  ${k.unique ? "UNIQUE KEY" : "KEY"} ${q(k.name)} (${keyCols(k.cols)})`);
    }
    for (const ch of t.checks.sort((a, b) => a.name < b.name ? -1 : 1)) {
      lines.push(`  CONSTRAINT ${q(ch.name)} CHECK ${ch.expr}`);
    }
    out.push(`CREATE TABLE ${q(t.name)} (\n${lines.join(",\n")}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;\n`);
  }

  out.push("-- Foreign keys\n");
  for (const f of fks.sort((a, b) => a.table + a.name < b.table + b.name ? -1 : 1)) out.push(f.sql);

  out.push("\nSET FOREIGN_KEY_CHECKS = 1;\n\n-- Triggers\nDELIMITER $$\n");
  const names = new Set(tables.keys());
  for (const g of guardTriggers(names)) out.push(g + "$$\n");
  const byParent = new Map<string, typeof deleteLinks>();
  for (const l of deleteLinks) byParent.set(l.parent, [...(byParent.get(l.parent) ?? []), l]);
  for (const [parent, links] of [...byParent].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    const body = links.sort((a, b) => a.child + a.col < b.child + b.col ? -1 : 1).map((l) =>
      l.action === "CASCADE"
        ? `  DELETE FROM ${q(l.child)} WHERE ${q(l.col)} = OLD.${q(l.refCol)};`
        : `  UPDATE ${q(l.child)} SET ${q(l.col)} = NULL WHERE ${q(l.col)} = OLD.${q(l.refCol)};`);
    out.push(`-- PostgreSQL's ON DELETE for links into tables with a history (so the history sees them)\n` +
      `CREATE TRIGGER ${q(shortName(`${parent}_delete_links`))} BEFORE DELETE ON ${q(parent)} FOR EACH ROW\n` +
      `IF COALESCE(@hpf_bulk_load, 0) = 0 THEN -- bulk copies switch it off (with FOREIGN_KEY_CHECKS = 0)\n${body.join("\n")}\nEND IF$$\n`);
  }
  for (const t of [...tables.values()].sort((a, b) => a.name < b.name ? -1 : 1)) {
    for (const ch of t.checkTriggers) {
      const rowExpr = ch.expr.replace(/`(\w+)`/g, (m, c) => t.cols.some((x) => x.c === c) ? `NEW.${m}` : m);
      for (const ev of ["INSERT", "UPDATE"]) {
        out.push(`CREATE TRIGGER ${q(shortName(`${ch.name}_${ev.toLowerCase()}`))} BEFORE ${ev} ON ${q(t.name)} FOR EACH ROW\n` +
          `IF NOT ${rowExpr} THEN ${fail(`CONSTRAINT ${ch.name} failed for ${t.name}`)}; END IF$$\n`);
      }
    }
  }
  const history = new Map<string, { act: string; events: Set<string> }>();
  for (const tr of cat.triggers) {
    if (!tr.act.includes("capture_change")) continue;
    const h = history.get(tr.t) ?? { act: tr.act, events: new Set<string>() };
    h.events.add(tr.ev);
    history.set(tr.t, h);
  }
  for (const [t, h] of history) {
    for (const s of changeTriggers(tables.get(t)!, h.act, tables, h.events)) out.push(s + "$$\n");
  }
  out.push("DELIMITER ;\n");
  return out.join("\n");
}

/**
 * What the API's MariaDB client (supabase/functions/api/mariadb.ts) needs to
 * know about each table: column types (to give values back the way Supabase
 * did), primary key, a generated key, and many-to-one links for embeds.
 */
export type Meta = Record<string, {
  pk: string[];
  cols: Record<string, string>;
  auto: string | null;
  uuid: string[];
  fks: Record<string, [string, string]>;
}>;

export function meta(cat: Catalog): Meta {
  const { tables } = plan(cat);
  const out: Meta = {};
  for (const t of [...tables.values()].sort((a, b) => a.name < b.name ? -1 : 1)) {
    out[t.name] = {
      pk: t.pk,
      cols: Object.fromEntries(t.cols.map((c) => [c.c, c.udt])),
      auto: t.cols.find((c) => defaultOf(c) === "AUTO")?.c ?? null,
      uuid: t.cols.filter((c) => c.def === "gen_random_uuid()").map((c) => c.c),
      fks: {},
    };
  }
  for (const con of cat.cons) {
    if (con.type !== "f") continue;
    const m = con.def.match(/^FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)/);
    if (m) out[con.t].fks[m[1]] = [m[2], m[3]];
  }
  return out;
}

export const metaText = (cat: Catalog) => JSON.stringify(meta(cat), null, 1) + "\n";

if (import.meta.main) {
  const here = new URL(".", import.meta.url);
  const cat: Catalog = JSON.parse(await Deno.readTextFile(new URL("catalog.json", here)));
  const outArg = Deno.args.indexOf("--out");
  const out = outArg >= 0 ? Deno.args[outArg + 1] : new URL("schema.sql", here);
  await Deno.writeTextFile(out, generate(cat));
  if (outArg < 0) await Deno.writeTextFile(new URL("../supabase/functions/api/mariadb_meta.json", here), metaText(cat));
  console.log(`wrote ${out instanceof URL ? "mariadb/schema.sql" : out}`);
}
