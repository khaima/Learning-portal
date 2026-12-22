// Connecting to MariaDB the way the portal will: UTC, exact numbers and dates as text.
import mysql from "mysql2/promise";

export type Conn = mysql.Connection;

export async function connect(url = Deno.env.get("MARIADB_URL")): Promise<Conn> {
  if (!url) throw new Error("Set MARIADB_URL, e.g. mysql://user:password@127.0.0.1:3306/hpf");
  const conn = await mysql.createConnection({
    uri: url,
    charset: "UTF8MB4_BIN",
    timezone: "Z",
    dateStrings: true, // DATETIME/DATE come back exactly as stored
    supportBigNumbers: true,
    bigNumberStrings: true, // BIGINT and DECIMAL as text: no rounding
    decimalNumbers: false,
  });
  await conn.query("SET time_zone = '+00:00', sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
  return conn;
}

/** Splits a mysql-client script (with DELIMITER lines) into statements. */
export function statements(sql: string): string[] {
  const out: string[] = [];
  let delim = ";", cur: string[] = [];
  for (const line of sql.split(/\r?\n/)) {
    const d = line.match(/^DELIMITER\s+(\S+)\s*$/);
    if (d) { delim = d[1]; continue; }
    if (!cur.length && (/^\s*--/.test(line) || !line.trim())) continue;
    cur.push(line);
    if (line.trimEnd().endsWith(delim)) {
      const s = cur.join("\n").trimEnd();
      out.push(s.slice(0, s.length - delim.length).trim());
      cur = [];
    }
  }
  if (cur.join("").trim()) out.push(cur.join("\n").trim());
  return out.filter(Boolean);
}

/** Drops every table in the connected database, then loads schema.sql. */
export async function loadSchema(conn: Conn, sql?: string): Promise<number> {
  sql ??= await Deno.readTextFile(new URL("schema.sql", import.meta.url));
  const [rows] = await conn.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()");
  await conn.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const r of rows as { t: string }[]) await conn.query(`DROP TABLE \`${r.t}\``);
  const list = statements(sql);
  for (const s of list) await conn.query(s);
  return list.length;
}
