/**
 * Sums up the reports the API tests write when they also run on MariaDB
 * (supabase/functions/api/mariadb_mirror.ts): one line per kind of
 * difference, with the tables and routes it came from. Test data only.
 *
 *   deno run --allow-read mirror-summary.ts <report folder>
 */
type Group = { kind: string; table: string; op: string; detail: string; routes: string[]; n: number };

const dir = Deno.args[0] ?? "mariadb-mirror-report";
let calls = 0, compared = 0;
const groups = new Map<string, Group>();
for (const e of Deno.readDirSync(dir)) {
  if (!e.name.endsWith(".json")) continue;
  const r = JSON.parse(Deno.readTextFileSync(`${dir}/${e.name}`)) as { calls: number; compared: number; groups: Group[] };
  calls += r.calls;
  compared += r.compared;
  for (const g of r.groups) {
    const key = `${g.kind}|${g.table}|${g.op}`;
    const have = groups.get(key);
    if (have) {
      have.n += g.n;
      have.routes = [...new Set([...have.routes, ...g.routes])].slice(0, 4);
    } else groups.set(key, { ...g, routes: g.routes.slice(0, 4) });
  }
}
const list = [...groups.values()].sort((a, b) => b.n - a.n);
const total = list.reduce((s, g) => s + g.n, 0);
const lines = [
  `### The API's tests, also run on MariaDB`,
  ``,
  `${calls} database calls, ${compared} answers compared, ${total} differences in ${list.length} groups.`,
  `Most come from the tests' stand-in (its sample rows leave out fields a real database fills in); see docs/MARIADB-MIGRATION.md.`,
  ``,
  `| n | kind | table | call | example | routes |`,
  `|---:|---|---|---|---|---|`,
  ...list.map((g) => `| ${g.n} | ${g.kind} | ${g.table} | ${g.op} | ${g.detail.slice(0, 120).replace(/\|/g, "\\|").replace(/\n/g, " ")} | ${g.routes.join(", ")} |`),
];
console.log(lines.join("\n"));
