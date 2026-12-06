/**
 * The M&E Airtable account, read live (airtable.ts; GET /me/airtable…):
 * a table becomes a chart per field, records are read page by page, and
 * without the AIRTABLE_TOKEN secret the routes say so. Airtable itself is
 * a stand-in here: nothing leaves the test.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { call, freshWorld } from "./test_world.ts";
import { baseSchema, clearAirtableCache, describeTables, nameLinkedRecords, summarizeField, summarizeTable, tableRecords, type TableInfo } from "./airtable.ts";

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

Deno.test("Airtable: linked records show their names, not their ids", async () => {
  clearAirtableCache();
  const A = "recAAAAAAAAAAAAAA", B = "recBBBBBBBBBBBBBB", R = "recRRRRRRRRRRRRRR";
  const asked: string[] = [];
  const fake = ((url: string, init?: RequestInit) => {
    asked.push(`${init?.method ?? "GET"} ${url}`);
    const u = new URL(String(url));
    let body: unknown;
    if (u.pathname.endsWith("/tables")) body = { tables: [
      { id: "tblDDDDDDDDDDDDDD", name: "Donors", primaryFieldId: "fD1", fields: [
        { id: "fD1", name: "Name", type: "singleLineText" },
        { id: "fD2", name: "Schools", type: "multipleRecordLinks", options: { linkedTableId: "tblSSSSSSSSSSSSSS" } },
        { id: "fD3", name: "Region (from Schools)", type: "multipleLookupValues", options: { recordLinkFieldId: "fD2", fieldIdInLinkedTable: "fS2" } },
      ] },
      { id: "tblSSSSSSSSSSSSSS", name: "Schools", primaryFieldId: "fS1", fields: [
        { id: "fS1", name: "Name", type: "singleLineText" },
        { id: "fS2", name: "Region", type: "multipleRecordLinks", options: { linkedTableId: "tblRRRRRRRRRRRRRR" } },
      ] },
      { id: "tblRRRRRRRRRRRRRR", name: "Regions", primaryFieldId: "fR1", fields: [{ id: "fR1", name: "Name", type: "singleLineText" }] },
    ] };
    else if (u.pathname.endsWith("/tblSSSSSSSSSSSSSS")) body = { records: [{ id: A, fields: { fS1: "Mayam SS" } }, { id: B, fields: { fS1: "Ishibu SS" } }] };
    else if (u.pathname.endsWith("/tblRRRRRRRRRRRRRR")) body = { records: [{ id: R, fields: { fR1: "Taplejung" } }] };
    else body = { records: [] };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as typeof fetch;
  const tables = await baseSchema("pat_test", "appAAAAAAAAAAAAAA", fake);
  const donors = tables[0];
  assertEquals(donors.fields.map((x) => x.linksTo), [undefined, "tblSSSSSSSSSSSSSS", "tblRRRRRRRRRRRRRR"], "a lookup of a link names the far table");
  const records = [
    { id: "rec1", createdTime: "2026-01-01T00:00:00Z", fields: { fD1: "Bjorn", fD2: [A, B], fD3: [R, R] } },
    { id: "rec2", createdTime: "2026-01-01T00:00:00Z", fields: { fD1: "Asa", fD2: [A, "recZZZZZZZZZZZZZZ"] } },
  ];
  const named = await nameLinkedRecords("pat_test", "appAAAAAAAAAAAAAA", donors, tables, records, fake);
  assertEquals(named[0].fields.fD2, ["Mayam SS", "Ishibu SS"]);
  assertEquals(named[0].fields.fD3, ["Taplejung", "Taplejung"]);
  assertEquals(named[1].fields.fD2, ["Mayam SS", "recZZZZZZZZZZZZZZ"], "an id it can't find stays as it was");
  assertEquals(records[0].fields.fD2, [A, B], "the records it was given are left alone");
  const s = summarizeTable(donors, named);
  assertEquals(s.preview.rows[0], ["Bjorn", "Mayam SS, Ishibu SS", "Taplejung, Taplejung"]);
  assertEquals(s.fields[2].choices?.values, [{ label: "Taplejung", value: 2 }]);
  assert(asked.every((a) => a.startsWith("GET https://api.airtable.com/v0/")), "GETs to Airtable's API only");
  assert(asked.some((a) => a.includes("fields%5B%5D=fS1")), "only the linked table's primary field is read");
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
