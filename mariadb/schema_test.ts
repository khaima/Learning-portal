// Checks that schema.sql behaves on MariaDB the way the PostgreSQL database
// does: change history, append-only logs, guards, partial unique keys,
// checks. Needs an empty test database:
//   MARIADB_URL=mysql://root@127.0.0.1:3306/hpf_test deno task test
// Without MARIADB_URL only the offline tests run.
import { assert, assertEquals, assertRejects } from "@std/assert";
import { connect, loadSchema, statements } from "./db.ts";
import { norm } from "./compare.ts";
import { type Catalog, expr, generate, metaText } from "./gen-schema.ts";

const URL_ = Deno.env.get("MARIADB_URL");
/** JSON columns: the driver may hand them over parsed or as text. */
// deno-lint-ignore no-explicit-any
const j = (v: unknown): any => typeof v === "string" ? JSON.parse(v) : v;
const catalog: Catalog = JSON.parse(await Deno.readTextFile(new URL("catalog.json", import.meta.url)));

Deno.test("schema.sql is what gen-schema.ts makes from catalog.json", async () => {
  const onDisk = await Deno.readTextFile(new URL("schema.sql", import.meta.url));
  assert(onDisk === generate(catalog), "schema.sql is out of date: run deno task schema");
  const meta = await Deno.readTextFile(new URL("../supabase/functions/api/mariadb_meta.json", import.meta.url));
  assert(meta === metaText(catalog), "supabase/functions/api/mariadb_meta.json is out of date: run deno task schema");
});

Deno.test("expressions convert", () => {
  assertEquals(expr("(code ~ '^[A-Z]{2,4}$'::text)", ["code"]), "(`code` REGEXP '^[A-Z]{2,4}$')");
  assertEquals(expr("(permission ~ '^[a-z_]+(\\.[a-z_]+)+$'::text)", ["permission"]),
    "(`permission` REGEXP '^[a-z_]+(\\\\.[a-z_]+)+$')");
  assertEquals(expr("((trigger = ANY (ARRAY['manual'::text, 'auto'::text])))", ["trigger"]),
    "((`trigger` IN ('manual', 'auto')))");
  assertEquals(expr("(cardinality(uses) > 0)", ["uses"]), "(JSON_LENGTH(`uses`) > 0)");
  assertEquals(expr("(auto_clean <@ ARRAY['duplicate'::text, 'outlier'::text])", ["auto_clean"]),
    "(JSON_CONTAINS(JSON_ARRAY('duplicate', 'outlier'), `auto_clean`))");
});

Deno.test("the copy check treats equal values as equal, and only those", () => {
  assertEquals(norm("numeric", "12.50"), norm("numeric", "12.5000000000"));
  assertEquals(norm("numeric", "0.000"), "0");
  assert(norm("numeric", "12.5") !== norm("numeric", "125"));
  assertEquals(norm("bool", true), norm("bool", 1));
  assertEquals(norm("bool", false), norm("bool", "0"));
  assertEquals(norm("jsonb", { b: 1, a: [1, { y: 2, x: 1 }] }), norm("jsonb", '{"a":[1,{"x":1,"y":2}],"b":1}'));
  assert(norm("jsonb", [1, 2]) !== norm("jsonb", [2, 1]));
  assertEquals(norm("int8", "9007199254740993"), norm("int8", "9007199254740993"));
  assertEquals(norm("uuid", "AB-CD"), "ab-cd");
  assertEquals(norm("text", null), null);
  assert(norm("text", "") !== null);
});

Deno.test("statements split on DELIMITER", () => {
  assertEquals(statements("SET a = 1;\n-- note\nDELIMITER $$\nCREATE TRIGGER x\nBEGIN SELECT 1; END$$\nDELIMITER ;\nSELECT 2;"),
    ["SET a = 1", "CREATE TRIGGER x\nBEGIN SELECT 1; END", "SELECT 2"]);
});

const live = { ignore: !URL_, sanitizeResources: false, sanitizeOps: false };

Deno.test({ name: "MariaDB: schema loads and behaves", ...live, fn: async (t) => {
  const db = await connect(URL_);
  try {
    const n = await loadSchema(db);
    assert(n > 300, `only ${n} statements`);
    const one = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) =>
      ((await db.query(sql, args))[0] as T[])[0];
    const log = () => one<{ n: number }>("SELECT COUNT(*) AS n FROM change_log").then((r) => Number(r.n));

    await t.step("change history records who, what and where", async () => {
      await db.query("SET @hpf_actor_id = 'u-1', @hpf_actor_role = 'admin', @hpf_actor_kind = 'staff', @hpf_route = 'POST /counties'");
      await db.query("INSERT INTO counties (name, code) VALUES ('Kilifi', 'KLF')");
      const r = await one<Record<string, unknown>>("SELECT * FROM change_log ORDER BY id DESC LIMIT 1");
      assertEquals([r.table_name, r.record_id, r.op, r.actor_id, r.actor_kind, r.route, r.county],
        ["counties", "Kilifi", "insert", "u-1", "staff", "POST /counties", "Kilifi"]);
      const row = j(r.new_row);
      assertEquals(row.code, "KLF");
      assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}\+00:00$/.test(row.created_at), row.created_at);
      assertEquals(r.old_row, null);
    });

    await t.step("an update that changes nothing isn't recorded; a real one lists its columns", async () => {
      const before = await log();
      await db.query("UPDATE counties SET code = 'KLF' WHERE name = 'Kilifi'");
      assertEquals(await log(), before);
      await db.query("UPDATE counties SET code = 'KIL' WHERE name = 'Kilifi'");
      const r = await one<Record<string, unknown>>("SELECT * FROM change_log ORDER BY id DESC LIMIT 1");
      assertEquals([r.op, j(r.changed), j(r.old_row).code], ["update", ["code"], "KLF"]);
    });

    await t.step("a school's changes carry its school and county", async () => {
      await db.query("INSERT INTO schools (id, name, county, code, seq) VALUES ('KLF-001', 'Test School', 'Kilifi', 'KLF001', 1)");
      const r = await one<Record<string, unknown>>("SELECT * FROM change_log ORDER BY id DESC LIMIT 1");
      assertEquals([r.table_name, r.school_id, r.county], ["schools", "KLF-001", "Kilifi"]);
    });

    await t.step("booleans are JSON true/false; secrets stay out of the history", async () => {
      await db.query("SET FOREIGN_KEY_CHECKS = 0");
      const id = "11111111-2222-4333-8444-555555555555";
      await db.query("INSERT INTO profiles (id, role, temporary_password_hash, must_change_password) VALUES (?, 'teacher', 'secret-hash', 1)", [id]);
      let r = await one<Record<string, unknown>>("SELECT * FROM change_log ORDER BY id DESC LIMIT 1");
      const row = j(r.new_row);
      assertEquals(row.must_change_password, true);
      assert(!("temporary_password_hash" in row), "a password hash reached the change history");
      await db.query("UPDATE profiles SET temporary_password_hash = 'other' WHERE id = ?", [id]);
      r = await one<Record<string, unknown>>("SELECT * FROM change_log ORDER BY id DESC LIMIT 1");
      assertEquals(j(r.changed), ["temporary_password_hash"]); // that it changed is kept; the value isn't
      await db.query("SET FOREIGN_KEY_CHECKS = 1");
    });

    await t.step("bulk copies can switch the history off", async () => {
      const before = await log();
      await db.query("SET @hpf_skip_change_log = 1");
      await db.query("INSERT INTO counties (name, code) VALUES ('Kwale', 'KWL')");
      await db.query("SET @hpf_skip_change_log = NULL");
      assertEquals(await log(), before);
    });

    await t.step("logs are append-only", async () => {
      await assertRejects(() => db.query("UPDATE change_log SET op = 'x'"), Error, "append-only");
      await assertRejects(() => db.query("DELETE FROM change_log"), Error, "append-only");
      await db.query("INSERT INTO audit_log (id, action, target_type) VALUES (1, 'test', 'x')");
      await assertRejects(() => db.query("DELETE FROM audit_log"), Error, "append-only");
    });

    await t.step("checks hold, including regular expressions", async () => {
      await assertRejects(() => db.query("INSERT INTO academic_years (id, label, starts_on, ends_on) VALUES ('20x6', 'Bad', '2026-01-01', '2026-12-01')"));
      await assertRejects(() => db.query("INSERT INTO academic_years (id, label, starts_on, ends_on) VALUES ('2026', 'Bad', '2026-12-01', '2026-01-01')"));
      await db.query("INSERT INTO academic_years (id, label, starts_on, ends_on, is_current) VALUES ('2026', '2026', '2026-01-01', '2026-12-01', 1)");
    });

    await t.step("partial unique keys only apply where PostgreSQL's did", async () => {
      // academic_years_one_current: one current year at most
      await assertRejects(() => db.query("INSERT INTO academic_years (id, label, starts_on, ends_on, is_current) VALUES ('2027', '2027', '2027-01-01', '2027-12-01', 1)"));
      await db.query("INSERT INTO academic_years (id, label, starts_on, ends_on, is_current) VALUES ('2027', '2027', '2027-01-01', '2027-12-01', 0)");
      await db.query("INSERT INTO academic_years (id, label, starts_on, ends_on, is_current) VALUES ('2028', '2028', '2028-01-01', '2028-12-01', 0)");
      // subjects_name_key: unique by lower(name)
      await db.query("INSERT INTO subjects (id, name) VALUES ('s1', 'Maths')");
      await assertRejects(() => db.query("INSERT INTO subjects (id, name) VALUES ('s2', 'maths')"));
      // hidden helper columns don't show in SELECT *
      const s = await one<Record<string, unknown>>("SELECT * FROM subjects WHERE id = 's1'");
      assert(!Object.keys(s).some((k) => k.startsWith("_")), Object.keys(s).join(","));
    });

    await t.step("scope assignments: kept, never edited, ended once", async () => {
      await db.query("SET FOREIGN_KEY_CHECKS = 0");
      const p = "11111111-2222-4333-8444-555555555555";
      await assertRejects(() => db.query("INSERT INTO staff_scopes (id, profile_id, scope_type, county) VALUES ('x', ?, 'county', NULL)", [p]), Error, "staff_scopes_place_check");
      await db.query("INSERT INTO staff_scopes (id, profile_id, scope_type, county) VALUES ('sc1', ?, 'county', 'Kilifi')", [p]);
      await assertRejects(() => db.query("INSERT INTO staff_scopes (id, profile_id, scope_type, county) VALUES ('sc2', ?, 'county', 'Kilifi')", [p]));
      await assertRejects(() => db.query("DELETE FROM staff_scopes WHERE id = 'sc1'"), Error, "kept");
      await assertRejects(() => db.query("UPDATE staff_scopes SET note = 'x' WHERE id = 'sc1'"), Error, "cannot be changed");
      await db.query("UPDATE staff_scopes SET ended_at = CURRENT_TIMESTAMP(6) WHERE id = 'sc1'");
      await assertRejects(() => db.query("UPDATE staff_scopes SET ended_at = '2020-01-01' WHERE id = 'sc1'"), Error, "already ended");
      // ended, so a new open one for the same county is allowed
      await db.query("INSERT INTO staff_scopes (id, profile_id, scope_type, county) VALUES ('sc2', ?, 'county', 'Kilifi')", [p]);
      await db.query("SET FOREIGN_KEY_CHECKS = 1");
    });

    await t.step("renaming a county carries through to scope assignments", async () => {
      await db.query("UPDATE counties SET name = 'Kilifi County' WHERE name = 'Kilifi'");
      const r = await one<{ county: string }>("SELECT county FROM staff_scopes WHERE id = 'sc2'");
      assertEquals(r.county, "Kilifi County");
    });

    await t.step("deleting a folder empties it, and the history shows the items that moved", async () => {
      await db.query("INSERT INTO library_folders (id, name) VALUES ('fld1', 'Maths')");
      const [cols] = await db.query("SHOW COLUMNS FROM library_items");
      // Fill whatever the items table requires, so the step follows the schema.
      const need = (cols as { Field: string; Null: string; Default: unknown; Extra: string }[])
        .filter((c) => c.Null === "NO" && c.Default === null && !c.Extra.includes("GENERATED") && !["id", "folder_id"].includes(c.Field));
      const vals: Record<string, string> = { subject: "Maths", type: "pdf", title: "T", kind: "file" };
      await db.query(`INSERT INTO library_items (id, folder_id${need.map((c) => ", `" + c.Field + "`").join("")}) VALUES ('li1', 'fld1'${need.map(() => ", ?").join("")})`,
        need.map((c) => vals[c.Field] ?? "x"));
      const before = await log();
      await db.query("DELETE FROM library_folders WHERE id = 'fld1'");
      assertEquals((await one<{ folder_id: string | null }>("SELECT folder_id FROM library_items WHERE id = 'li1'")).folder_id, null);
      const rows = (await db.query("SELECT table_name, record_id, op, changed FROM change_log WHERE id > ? ORDER BY id", [before]))[0] as Record<string, unknown>[];
      assertEquals(rows.map((r) => [r.table_name, r.record_id, r.op]), [["library_items", "li1", "update"], ["library_folders", "fld1", "delete"]]);
      assertEquals(j(rows[0].changed), ["folder_id"]);
      // The link itself still refuses an item in a folder that doesn't exist.
      await assertRejects(() => db.query("UPDATE library_items SET folder_id = 'nope' WHERE id = 'li1'"), Error, "foreign key");
    });

    await t.step("notifications: kept, and stay read", async () => {
      await db.query("INSERT INTO notifications (id, recipient_kind, recipient_id, kind, title, dedupe_key) VALUES ('n1', 'staff', 'u-1', 'k', 'T', 'd1')");
      await assertRejects(() => db.query("UPDATE notifications SET title = 'x' WHERE id = 'n1'"), Error, "cannot be changed");
      await db.query("UPDATE notifications SET read_at = CURRENT_TIMESTAMP(6) WHERE id = 'n1'");
      await assertRejects(() => db.query("UPDATE notifications SET read_at = NULL WHERE id = 'n1'"), Error, "stays read");
      await assertRejects(() => db.query("DELETE FROM notifications"), Error, "cannot be deleted");
    });
  } finally {
    await db.end();
  }
} });
