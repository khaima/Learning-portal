/**
 * The M&E Airtable account, read live (airtable.ts; GET /me/airtable…):
 * a table becomes a chart per field, records are read page by page, and
 * without the AIRTABLE_TOKEN secret the routes say so. Airtable itself is
 * a stand-in here: nothing leaves the test.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { call, freshWorld } from "./test_world.ts";
import { clearAirtableCache, describeTables, summarizeField, summarizeTable, tableRecords, type TableInfo } from "./airtable.ts";

const F = (id: string, name: string, type: string) => ({ id, name, type });

Deno.test("Airtable: each kind of field becomes its own chart", () => {
  const choice = summarizeField(F("f1", "County", "singleSelect"), ["Meru", "Meru", "Narok", null, ""]);
  assertEquals(choice.kind, "choice");
  assertEquals(choice.filled, 3);
  assertEquals(choice.choices?.values[0], { label: "Meru", value: 2 });

  const num = summarizeField(F("f2", "Learners", "number"), [10, 20, 30, null]);
  assertEquals(num.kind, "number");
  assertEquals([num.number?.sum, num.number?.average, num.number?.min, num.number?.max], [60, 20, 10, 30]);
  assertEquals(num.number?.bins.reduce((t, b) => t + b.value, 0), 3, "every value is in a bin");

  const date = summarizeField(F("f3", "Visit", "date"), ["2026-01-05", "2026-01-20", "2026-03-01"]);
  assertEquals(date.kind, "date");
  assertEquals(date.months, [{ label: "2026-01", value: 2 }, { label: "2026-03", value: 1 }]);

  const lookupNumbers = summarizeField(F("f4", "Total (rollup)", "rollup"), [5, 7]);
  assertEquals(lookupNumbers.kind, "number", "a rollup of numbers is a number");

  const people = summarizeField(F("f5", "Owner", "singleCollaborator"), [{ id: "u1", name: "Amina" }, { id: "u1", name: "Amina" }]);
  assertEquals(people.choices?.values, [{ label: "Amina", value: 2 }]);

  const tick = summarizeField(F("f6", "Done", "checkbox"), [true, true, null]);
  assertEquals(tick.choices?.values, [{ label: "Yes", value: 2 }]);

  const links = summarizeField(F("f7", "Schools", "multipleRecordLinks"), [["rec1", "rec2"], ["rec3"], []]);
  assertEquals([links.kind, links.filled, links.items?.total], ["items", 2, 3]);

  const email = summarizeField(F("f8", "Email", "email"), ["a@x.org", "b@x.org"]);
  assertEquals(email.kind, "private");
  assert(!("choices" in email), "contact details: only how full, never the values");

  const notes = summarizeField(F("f9", "Notes", "multilineText"), ["one", "two", "three"]);
  assertEquals([notes.kind, notes.distinct], ["text", 3], "free text that never repeats isn't charted as choices");
});

Deno.test("Airtable: a table's summary, its preview without contact details, and how a base is built", () => {
  const table: TableInfo = { id: "tblAAAAAAAAAAAAAA", name: "Schools", primaryFieldId: "f1", fields: [F("f1", "Name", "singleLineText"), F("f2", "Email", "email"), F("f3", "Status", "singleSelect")] };
  const records = [
    { id: "rec1", createdTime: "2026-02-01T10:00:00.000Z", fields: { f1: "A", f2: "a@x.org", f3: "Active" } },
    { id: "rec2", createdTime: "2026-03-01T10:00:00.000Z", fields: { f1: "B", f3: "Active" } },
  ];
  const s = summarizeTable(table, records);
  assertEquals(s.records, 2);
  assertEquals(s.preview.columns, ["Name", "Status"]);
  assertEquals(s.preview.rows[0], ["A", "Active"]);
  assertEquals(s.added, [{ label: "2026-02", value: 1 }, { label: "2026-03", value: 1 }]);
  const d = describeTables([table]);
  assertEquals(d.tables, [{ id: "tblAAAAAAAAAAAAAA", name: "Schools", fields: 3 }]);
  assertEquals(d.fieldTypes.reduce((t, x) => t + x.value, 0), 3);
});

Deno.test("Airtable: records are read page by page, and only read", async () => {
  clearAirtableCache();
  const asked: { url: string; method: string }[] = [];
  const fake = ((url: string, init?: RequestInit) => {
    asked.push({ url: String(url), method: init?.method ?? "GET" });
    const page = new URL(String(url)).searchParams.get("offset");
    const body = page ? { records: [{ id: "rec2", createdTime: "2026-01-01T00:00:00Z", fields: {} }] } : { records: [{ id: "rec1", createdTime: "2026-01-01T00:00:00Z", fields: {} }], offset: "next" };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as typeof fetch;
  const r = await tableRecords("pat_test", "appAAAAAAAAAAAAAA", "tblAAAAAAAAAAAAAA", fake);
  assertEquals(r.records.map((x) => x.id), ["rec1", "rec2"]);
  assertEquals(r.truncated, false);
  assertEquals(asked.length, 2);
  assert(asked.every((a) => a.method === "GET" && a.url.startsWith("https://api.airtable.com/v0/")), "GETs to Airtable's API only");
});

Deno.test("Airtable: without the token the routes say so, and only M&E may ask", async () => {
  freshWorld();
  const list = await call("GET", "/me/airtable", "tok_me");
  assertEquals(list.status, 200);
  assertEquals(list.json.configured, false);
  assertEquals(list.json.bases.length, 4, "the snapshot's bases, with their automations");
  const base = await call("GET", "/me/airtable/appJZZxgNUEbh2Oi9", "tok_me");
  assertEquals([base.json.configured, base.json.base.name, base.json.automations.length], [false, "QEP", 16]);
  assertEquals((await call("GET", "/me/airtable/not-a-base", "tok_me")).status, 400);
  assertEquals((await call("GET", "/me/airtable/appJZZxgNUEbh2Oi9/tblAAAAAAAAAAAAAA", "tok_me")).json.configured, false);
  for (const tok of ["tok_admin", "tok_education_team", "tok_teacher"]) assertEquals((await call("GET", "/me/airtable", tok)).status, 403, tok);
});
