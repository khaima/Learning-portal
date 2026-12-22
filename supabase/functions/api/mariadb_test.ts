// The MariaDB client (mariadb.ts) answers the way Supabase does. Unit tests
// run anywhere; the database tests need an empty MariaDB 10.11:
//   MARIADB_URL=mysql://root@127.0.0.1:3306/hpf_api_test deno test --allow-all mariadb_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";
import { createMariaClient, fromDb, toDb, toDbError, tsFromDb, tsToDb } from "./mariadb.ts";

Deno.test("timestamps go in as UTC and come back as PostgreSQL prints them", () => {
  assertEquals(tsToDb("2026-10-03T08:01:02.123Z"), "2026-10-03 08:01:02.123000");
  assertEquals(tsToDb("2026-10-03T11:01:02.123456+03:00"), "2026-10-03 08:01:02.123456");
  assertEquals(tsToDb("2026-10-03 08:01:02+00"), "2026-10-03 08:01:02.000000");
  assertEquals(tsToDb("2026-10-03"), "2026-10-03 00:00:00.000000");
  assertEquals(tsToDb(new Date("2026-01-01T00:00:00Z")), "2026-01-01 00:00:00.000000");
  assertEquals(tsFromDb("2026-10-03 08:01:02.123000"), "2026-10-03T08:01:02.123+00:00");
  assertEquals(tsFromDb("2026-10-03 08:01:02.000000"), "2026-10-03T08:01:02+00:00");
  assertEquals(Date.parse(tsFromDb(tsToDb("2026-10-03T08:01:02.5Z"))!), Date.parse("2026-10-03T08:01:02.5Z"));
});

Deno.test("values convert both ways", () => {
  assertEquals(toDb("bool", true), 1);
  assertEquals(fromDb("bool", 0), false);
  assertEquals(toDb("jsonb", { a: [1] }), '{"a":[1]}');
  assertEquals(fromDb("jsonb", '{"a":[1]}'), { a: [1] });
  assertEquals(toDb("_text", ["x"]), '["x"]');
  assertEquals(fromDb("numeric", "12.50"), 12.5);
  assertEquals(fromDb("int8", "42"), 42);
  assertEquals(toDb("date", "2026-10-03T08:00:00Z"), "2026-10-03");
});

Deno.test("MariaDB errors read like PostgreSQL's", () => {
  const dup = toDbError({ errno: 1062, sqlMessage: "Duplicate entry 'x' for key 'subjects.subjects_name_key'" });
  assertEquals([dup.code, dup.message], ["23505", 'duplicate key value violates unique constraint "subjects_name_key"']);
  assertEquals(toDbError({ errno: 1452, sqlMessage: "Cannot add or update a child row" }).code, "23503");
  assertEquals(toDbError({ errno: 1644, sqlMessage: "audit_log is append-only" }).message, "audit_log is append-only");
});

const URL_ = Deno.env.get("MARIADB_URL");

Deno.test({ name: "MariaDB client against a real database", ignore: !URL_, sanitizeResources: false, sanitizeOps: false, fn: async (t) => {
  const { connect, loadSchema } = await import("../../../mariadb/db.ts");
  const setup = await connect(URL_);
  await loadSchema(setup);
  await setup.end();

  let ctx: Record<string, string> | null = null;
  const key = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i)));
  const db = createMariaClient({ url: URL_!, context: () => ctx, cronSecret: "s".repeat(64), secretsKey: key });
  try {
    await t.step("insert, then read back with Supabase's shapes", async () => {
      let r = await db.from("counties").insert({ name: "Narok", code: "NRK" }).select().single();
      assertEquals(r.error, null);
      assertEquals([r.data.name, r.data.code, r.data.created_by], ["Narok", "NRK", ""]);
      assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?\+00:00$/.test(r.data.created_at), r.data.created_at);
      r = await db.from("schools").insert([
        { id: "sch_1", name: "Aitong Primary", county: "Narok", code: "NRK-001", seq: 1 },
        { id: "sch_2", name: "Olpusimoru Primary", county: "Narok", code: "NRK-002", seq: 2 },
      ]);
      assertEquals([r.error, r.data], [null, null]); // no .select(): no rows back
      r = await db.from("academic_years").insert({ id: "2026", label: "2026", starts_on: "2026-01-01", ends_on: "2026-12-31", is_current: true }).select("id, is_current, starts_on").single();
      assertEquals(r.data, { id: "2026", is_current: true, starts_on: "2026-01-01" });
    });

    await t.step("filters, order (NULLs as PostgreSQL places them), range, counts", async () => {
      await db.from("subjects").insert([
        { id: "maths", name: "Mathematics", sort_order: 2 },
        { id: "eng", name: "English", sort_order: 1, archived_at: "2026-02-01T00:00:00Z" },
        { id: "kis", name: "Kiswahili", sort_order: 3 },
      ]);
      let r = await db.from("subjects").select("id").order("archived_at", { ascending: false });
      assertEquals(r.data.map((x: { id: string }) => x.id)[0] !== "eng", true); // DESC: NULLs first
      r = await db.from("subjects").select("id").order("archived_at").order("sort_order");
      assertEquals(r.data.map((x: { id: string }) => x.id), ["eng", "maths", "kis"]);
      r = await db.from("subjects").select("id").is("archived_at", null).order("id");
      assertEquals(r.data.map((x: { id: string }) => x.id), ["kis", "maths"]);
      r = await db.from("subjects").select("id").not("archived_at", "is", null);
      assertEquals(r.data, [{ id: "eng" }]);
      r = await db.from("subjects").select("id").in("id", ["maths", "kis", "nope"]).order("id", { ascending: false });
      assertEquals(r.data, [{ id: "maths" }, { id: "kis" }]);
      r = await db.from("subjects").select("id").in("id", []);
      assertEquals(r.data, []);
      r = await db.from("subjects").select("id").ilike("name", "ENG%");
      assertEquals(r.data, [{ id: "eng" }]);
      r = await db.from("subjects").select("id").gte("sort_order", 2).lt("sort_order", 3);
      assertEquals(r.data, [{ id: "maths" }]);
      r = await db.from("subjects").select("id").order("sort_order").range(1, 2);
      assertEquals(r.data, [{ id: "maths" }, { id: "kis" }]);
      r = await db.from("subjects").select("id", { count: "exact", head: true }).neq("id", "eng");
      assertEquals([r.data, r.count], [null, 2]);
      r = await db.from("schools").select("code").like("code", "NRK-%").order("code").limit(1);
      assertEquals(r.data, [{ code: "NRK-001" }]);
      r = await db.from("subjects").select("id").eq("id", null);
      assertEquals(r.data, []); // PostgREST: eq null matches nothing
    });

    await t.step("single and maybeSingle", async () => {
      let r = await db.from("subjects").select("id").eq("id", "nope").maybeSingle();
      assertEquals([r.data, r.error], [null, null]);
      r = await db.from("subjects").select("id").eq("id", "nope").single();
      assertEquals(r.error?.code, "PGRST116");
      r = await db.from("subjects").select("id").maybeSingle();
      assertEquals(r.error?.code, "PGRST116");
    });

    await t.step("update and delete, with and without rows back", async () => {
      let r = await db.from("subjects").update({ sort_order: 9 }).eq("id", "kis").select("id, sort_order");
      assertEquals(r.data, [{ id: "kis", sort_order: 9 }]);
      r = await db.from("subjects").update({ sort_order: 8 }).eq("id", "nope").select();
      assertEquals(r.data, []);
      r = await db.from("subjects").delete().eq("id", "kis").select("id");
      assertEquals(r.data, [{ id: "kis" }]);
      r = await db.from("subjects").select("id", { count: "exact", head: true });
      assertEquals(r.count, 2);
    });

    await t.step("upsert on a chosen key; ignoreDuplicates leaves rows and guards alone", async () => {
      await db.from("profiles").insert({ id: "11111111-2222-4333-8444-555555555555", role: "teacher" }).then((r) => {
        // profiles needs its sign-in account first
        assertEquals(r.error?.code, "23503");
      });
      let r = await db.from("notifications").upsert({ id: "n1", recipient_kind: "staff", recipient_id: "u1", kind: "k", title: "T", dedupe_key: "d" },
        { onConflict: "recipient_id,dedupe_key", ignoreDuplicates: true }).select("id");
      assertEquals(r.data, [{ id: "n1" }]);
      // the same again: nothing new, nothing changed, and no "cannot be changed" from the guard
      r = await db.from("notifications").upsert({ id: "n2", recipient_kind: "staff", recipient_id: "u1", kind: "k", title: "Other", dedupe_key: "d" },
        { onConflict: "recipient_id,dedupe_key", ignoreDuplicates: true }).select("id");
      assertEquals([r.error, r.data], [null, []]);
      r = await db.from("school_code_counters").upsert({ school_id: "sch_1", kind: "L", last: 1 }, { onConflict: "school_id,kind" }).select("school_id, kind, last");
      assertEquals(r.data, [{ school_id: "sch_1", kind: "L", last: 1 }]);
      r = await db.from("school_code_counters").upsert({ school_id: "sch_1", kind: "L", last: 5 }, { onConflict: "school_id,kind" }).select("last");
      assertEquals(r.data, [{ last: 5 }]);
      r = await db.from("school_code_counters").select("last", { count: "exact" });
      assertEquals([r.count, r.data], [1, [{ last: 5 }]]); // updated in place, not added
    });

    await t.step("errors: duplicate, guard trigger, unknown column", async () => {
      let r = await db.from("subjects").insert({ id: "x", name: "mathematics" });
      assertEquals(r.error?.code, "23505");
      await db.from("audit_log").insert({ action: "test", target_type: "x" });
      r = await db.from("audit_log").delete().eq("action", "test");
      assertEquals([r.error?.code, r.error?.message], ["P0001", "audit_log is append-only"]);
      r = await db.from("subjects").select("nope");
      assertEquals(r.error?.code, "42703");
      r = await db.from("subjects").insert({ id: "y", name: "Y", nope: 1 });
      assertEquals(r.error?.code, "PGRST204");
    });

    await t.step("generated keys come back", async () => {
      const r = await db.from("audit_log").insert({ action: "seen", target_type: "x", details: { n: 1 } }).select("id, details").single();
      assert(r.data.id > 0);
      assertEquals(r.data.details, { n: 1 });
    });

    await t.step("the change history knows who acted", async () => {
      ctx = { "x-hpf-actor-id": "admin-id", "x-hpf-actor-role": "admin", "x-hpf-actor-kind": "staff", "x-hpf-request-id": "req-1", "x-hpf-route": "PATCH /schools/sch_1" };
      await db.from("schools").update({ name: "Aitong Primary School" }).eq("id", "sch_1");
      ctx = null;
      const r = await db.from("change_log").select("table_name, record_id, op, changed, actor_id, actor_kind, route, school_id, county, old_row")
        .eq("request_id", "req-1").single();
      assertEquals(r.error, null);
      assertEquals([r.data.table_name, r.data.record_id, r.data.op, r.data.changed, r.data.actor_id, r.data.actor_kind, r.data.route, r.data.school_id, r.data.county],
        ["schools", "sch_1", "update", ["name"], "admin-id", "staff", "PATCH /schools/sch_1", "sch_1", "Narok"]);
      assertEquals(r.data.old_row.name, "Aitong Primary");
    });

    await t.step("embedded many-to-one links (library_items(title))", async () => {
      const item = await db.from("library_items").insert({ id: "lib_1", title: "Book", subject: "English", type: "Reading" });
      assertEquals(item.error, null);
      const add = await db.from("library_badges").insert({ id: "b1", library_item_id: "lib_1", actor_kind: "learner", actor_id: "11111111-2222-4333-8444-555555555555", badge: "focused_reader" }).select("id");
      assertEquals(add.error, null);
      const r = await db.from("library_badges").select("id, badge, library_items(title)");
      assertEquals(r.data, [{ id: "b1", badge: "focused_reader", library_items: { title: "Book" } }]);
      const all = await db.from("library_badges").select("*, library_items(title)").single();
      assertEquals([all.data.actor_kind, all.data.library_items.title], ["learner", "Book"]);
    });

    await t.step("rpc: cron secret and the Kobo token (encrypted at rest)", async () => {
      assertEquals((await db.rpc("notify_cron_secret_ok", { candidate: "s".repeat(64) })).data, true);
      assertEquals((await db.rpc("notify_cron_secret_ok", { candidate: "x" })).data, false);
      assertEquals((await db.rpc("kobo_token_get")).data, null);
      await db.rpc("kobo_token_set", { token: "kobo-abc" });
      assertEquals((await db.rpc("kobo_token_get")).data, "kobo-abc");
      const raw = await db.from("change_log").select("id").eq("table_name", "app_secrets");
      assertEquals(raw.data, []);
      assertEquals((await db.rpc("nope")).error?.code, "PGRST202");
    });

    await t.step("an aborted query reports it", async () => {
      const r = await db.from("subjects").select("id").abortSignal(AbortSignal.abort());
      assertEquals(r.error?.code, "ABORT");
    });
  } finally {
    await db.close();
  }
} });
