/**
 * The M&E Airtable account, read live (airtable.ts; GET /me/airtable…):
 * a table becomes a chart per field, records are read page by page, and
 * without the AIRTABLE_TOKEN secret the routes say so. Airtable itself is
 * a stand-in here: nothing leaves the test.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { call, freshWorld } from "./test_world.ts";
import { baseSchema, clearAirtableCache, countriesOf, countryField, describeTables, filterRecords, indicatorFrom, INDICATORS, KPIS, kpiFrom, nameLinkedRecords, projectsFrom, summarizeField, summarizeTable, tableRecords, type TableInfo } from "./airtable.ts";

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
  assertEquals([num.number?.median, num.number?.distinct, num.number?.integer], [20, 3, true]);
  assertEquals(num.number?.exact, [{ label: "10", value: 1 }, { label: "20", value: 1 }, { label: "30", value: 1 }], "a short scale of whole numbers: each value counted");
  assertEquals(summarizeField(F("f2b", "Cost", "currency"), [1.5, 2.25]).number?.exact, null, "not whole numbers: no exact counts");

  const date = summarizeField(F("f3", "Visit", "date"), ["2026-01-05", "2026-01-20", "2026-03-01"]);
  assertEquals(date.kind, "date");
  assertEquals(date.months, [{ label: "2026-01", value: 2 }, { label: "2026-03", value: 1 }]);

  const lookupNumbers = summarizeField(F("f4", "Total (rollup)", "rollup"), [5, 7]);
  assertEquals(lookupNumbers.kind, "number", "a rollup of numbers is a number");

  const people = summarizeField(F("f5", "Owner", "singleCollaborator"), [{ id: "u1", name: "Amina" }, { id: "u1", name: "Amina" }]);
  assertEquals(people.choices?.values, [{ label: "Amina", value: 2 }]);

  const tick = summarizeField(F("f6", "Done", "checkbox"), [true, true, null]);
  assertEquals(tick.choices?.values, [{ label: "Yes", value: 2 }]);

  const tags = summarizeField({ ...F("f6b", "Tags", "multipleSelects"), choices: ["B", "A"] }, [["A", "B"], ["A"]]);
  assertEquals([tags.multi, tags.order], [true, ["B", "A"]], "a multiple choice says so, and keeps the field's own order");
  assertEquals(choice.multi, false);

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

Deno.test("Airtable: Kenya and Nepal, however a table writes them", () => {
  assertEquals(countriesOf("Kenya"), ["Kenya"]);
  assertEquals(countriesOf(["NP"]), ["Nepal"]);
  assertEquals(countriesOf("KE + NP"), ["Kenya", "Nepal"]);
  assertEquals(countriesOf("KE; NP"), ["Kenya", "Nepal"]);
  assertEquals(countriesOf("Denmark"), []);
  assertEquals(countriesOf("Kenyatta Road"), [], "a word that only starts like a country isn't one");
  assertEquals(countriesOf(null), []);
});

Deno.test("Airtable: a table filtered to one country, and to a value picked on a chart", () => {
  const table: TableInfo = { id: "tblAAAAAAAAAAAAAA", name: "Pipeline", primaryFieldId: "f1", fields: [
    F("f1", "Line", "singleLineText"), F("f2", "Country(zzzz)", "singleSelect"), F("f3", "Activity Country", "singleSelect"),
    F("f4", "Country", "singleSelect"), { ...F("f5", "Status", "singleSelect"), choices: ["Completed", "On-going"] },
  ] };
  const rec = (id: string, country: string | null, status: string) => ({ id, createdTime: "2026-01-01T00:00:00Z", fields: { f1: id, f2: "Nepal", f3: country === "Kenya" ? "KE" : country ? "NP" : null, f4: country, f5: status } });
  const records = [rec("a", "Kenya", "Completed"), rec("b", "Kenya", "On-going"), rec("c", "Nepal", "Completed"), rec("d", null, "Completed")];
  assertEquals(countryField(table, records)?.name, "Country", "archived fields are passed over; on a tie the shorter name");

  const all = filterRecords(table, records, {});
  assertEquals(all.records.length, 4);
  assertEquals(all.country.counts, { Kenya: 2, Nepal: 1, neither: 1 });
  const kenya = filterRecords(table, records, { country: "Kenya" });
  assertEquals(kenya.records.map((r) => r.id), ["a", "b"]);
  assertEquals(kenya.country.picked, "Kenya");
  const done = filterRecords(table, records, { country: "Kenya", field: "f5", value: "Completed" });
  assertEquals(done.records.map((r) => r.id), ["a"]);
  assertEquals(done.drill, { id: "f5", name: "Status", value: "Completed" });
  assertEquals(filterRecords(table, records, { country: "Denmark" }).records.length, 4, "only Kenya and Nepal narrow it");

  const s = summarizeTable(table, all.records, false, { splitBy: all.countryField });
  assertEquals(s.fields.find((f) => f.id === "f5")?.split, [{ label: "Completed", Kenya: 1, Nepal: 1 }, { label: "On-going", Kenya: 1, Nepal: 0 }]);
  assert(!s.fields.find((f) => f.id === "f4")?.split, "the country field itself isn't split by country");
  assert(!summarizeTable(table, all.records).fields.some((f) => f.split), "no split unless asked");

  const noCountry: TableInfo = { ...table, fields: [F("f1", "Line", "singleLineText")] };
  assertEquals(filterRecords(noCountry, records, { country: "Kenya" }).records.length, 4, "a table without a country field isn't narrowed");
});

Deno.test("Airtable: programmes and their headline figures, by country", () => {
  const T = (id: string, name: string, fields: TableInfo["fields"] = [F("f1", "Name", "singleLineText")]): TableInfo => ({ id, name, primaryFieldId: "f1", fields });
  const bases = [
    { id: "appKrszB9B9sZ7Kbs", name: "Base 0", permissionLevel: "read" }, { id: "appCxUs50qkzdJX7C", name: "SDP", permissionLevel: "read" },
    { id: "appNEWNEWNEWNEWNE", name: "New base", permissionLevel: "read" },
  ];
  const schemas = {
    appKrszB9B9sZ7Kbs: [T("tbl1", "Schools 🌍"), T("tbl2", "MEP_Schools_Donors")],
    appCxUs50qkzdJX7C: [T("tbl3", "SDC_Activities"), T("tbl4", "SDI_Activities"), T("tbl5", "Locations")],
    appNEWNEWNEWNEWNE: [T("tbl6", "Things"), T("tbl7", "Old things(zzzz)")],
  };
  const ps = projectsFrom(bases, schemas);
  assertEquals(ps.map((p) => p.code), ["MEP", "SDP", "REG", "New base"], "only bases the token reads; a new base is its own programme");
  assertEquals(ps.find((p) => p.code === "MEP")?.tables.map((t) => t.name), ["MEP_Schools_Donors"]);
  assertEquals(ps.find((p) => p.code === "REG")?.tables.map((t) => t.name), ["Schools 🌍"]);
  assertEquals(ps.find((p) => p.code === "SDP")?.tables.map((t) => t.group), ["Coffee", "IT Academy", null]);
  assertEquals(ps.find((p) => p.code === "New base")?.tables.map((t) => t.archived), [false, true]);

  const pipeline = T("tblP", "L_Infrastructure Pipeline", [F("f1", "Line", "singleLineText"), F("f2", "Country", "singleSelect"),
    { ...F("f3", "Project Status", "singleSelect"), choices: ["Completed", "On-going", "Upcoming"] }, F("f4", "Total Donation", "currency")]);
  const r = (country: string, status: string, gift: number) => ({ id: `r${Math.random()}`, createdTime: "2026-01-01T00:00:00Z", fields: { f2: country, f3: status, f4: gift } });
  const k = kpiFrom(KPIS.find((x) => x.label === "Pipeline lines")!, pipeline, [r("Kenya", "Completed", 100), r("Nepal", "Completed", 50), r("Nepal", "On-going", 25.5)]) as any;
  assertEquals(k.records, { total: 3, Kenya: 1, Nepal: 2 });
  assertEquals([k.sum.total, k.sum.Kenya, k.sum.Nepal], [175.5, 100, 75.5]);
  assertEquals(k.by.values.map((v: any) => [v.label, v.Kenya, v.Nepal]), [["Completed", 1, 1], ["On-going", 0, 1]], "in the field's own order, only values in use");

  const mep = T("tblM", "MEP_Schools_Donors", [F("f1", "School", "singleLineText"), F("f2", "Country (from Schools)", "multipleLookupValues"), F("f3", "Donor", "multilineText")]);
  const m = kpiFrom(KPIS.find((x) => x.label === "MEP schools")!, mep, [
    { id: "m1", createdTime: "", fields: { f2: ["Nepal"], f3: "A" } }, { id: "m2", createdTime: "", fields: { f2: ["Nepal"], f3: "A" } }, { id: "m3", createdTime: "", fields: { f2: ["Kenya"], f3: "B" } },
  ]) as any;
  assertEquals(m.distinct, { label: "Donors", total: 2, Kenya: 1, Nepal: 1 });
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
  const projects = await call("GET", "/me/airtable/projects", "tok_me");
  assertEquals([projects.status, projects.json.configured, projects.json.projects], [200, false, []], "/projects isn't taken for a base id");
  for (const tok of ["tok_admin", "tok_education_team", "tok_teacher"]) assertEquals((await call("GET", "/me/airtable", tok)).status, 403, tok);
});

Deno.test("the Staff dashboard's Airtable forms: totals only, never a name, a contact or a record; a programme's own forms in use", async () => {
  const fields = [
    F("fN", "Name", "singleLineText"), F("fC", "Country", "singleSelect"), F("fS", "Training status", "singleSelect"), F("fK", "County", "singleLineText"),
    F("fA", "Amount", "currency"), F("fR", "Rare amount", "number"), F("fD", "Training date", "date"), F("fP", "Phone number", "number"), F("fE", "Contact email", "email"),
    F("fO", "Field Officer", "singleSelect"), F("fT", "Teacher", "singleSelect"), F("fB", "Submitted_by", "singleSelect"), F("fU", "Owner of this", "singleCollaborator"),
    F("fX", "Remarks", "singleLineText"), F("fM", "Programme manager", "singleLineText"), F("fG", "Donor", "singleSelect"),
  ];
  const rec = (i: number, country: string) => ({ id: `rec${i}`, createdTime: "2026-05-01T00:00:00Z", fields: {
    fN: "Secret Person", fC: country, fS: i % 2 ? "Completed" : "Ongoing", fK: "Narok", fA: 100 * i, ...(i === 1 ? { fR: 777 } : {}), fD: "2026-05-02", fP: 254700000000 + i,
    fE: "secret@x.org", fO: "Secret Officer", fT: "Secret Teacher", fB: "Secret Sender", fU: { id: "u", name: "Secret Owner" }, fX: "Secret remark", fM: "Secret Manager", fG: "Secret Donor" } });
  const records = [rec(1, "Kenya"), rec(2, "Kenya"), rec(3, "Kenya"), rec(4, "Nepal")];
  const tables = [{ id: "tblAAAAAAAAAAAAAA", name: "Trainings", primaryFieldId: "fN", fields }, { id: "tblBBBBBBBBBBBBBB", name: "Old trainings(zzzz)", primaryFieldId: "fN", fields },
    { id: "tblFFFFFFFFFFFFFF", name: "FRM Feedback Log 💬", primaryFieldId: "fN", fields }, { id: "tblGGGGGGGGGGGGGG", name: "FRM_Response Actions", primaryFieldId: "fN", fields }];
  const QEP_BASE = "appJZZxgNUEbh2Oi9", REG_BASE = "appKrszB9B9sZ7Kbs", OTHER = "appZZZZZZZZZZZZZZ";
  const real = globalThis.fetch;
  Deno.env.set("AIRTABLE_TOKEN", "pat_staff_test");
  clearAirtableCache();
  globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url));
    if (u.hostname !== "api.airtable.com") return real(url, init);
    assertEquals(init?.method ?? "GET", "GET", "only read");
    const body = u.pathname.endsWith("/meta/bases") ? { bases: [{ id: QEP_BASE, name: "QEP", permissionLevel: "read" }, { id: OTHER, name: "HR", permissionLevel: "read" }, { id: REG_BASE, name: "Base 0", permissionLevel: "read" }] }
      : u.pathname.endsWith("/tables") ? { tables } : { records };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as typeof fetch;
  try {
    freshWorld();
    const list = (await call("GET", "/staff/dashboard/airtable", "tok_field_officer")).json;
    assertEquals(list.projects.find((p: any) => p.code === "QEP").tables, [{ id: "tblAAAAAAAAAAAAAA", name: "Trainings", group: null, archived: false }, { id: "tblBBBBBBBBBBBBBB", name: "Old trainings(zzzz)", group: null, archived: true }], "every form, the old one marked");
    assertEquals(list.projects.find((p: any) => p.code === "REG").tables.length, 2, "the registries the programmes share");
    assertEquals(list.projects.some((p: any) => p.code === "HR"), false, "no other base");
    assertEquals(list.unread, []);
    for (const id of ["tblFFFFFFFFFFFFFF", "tblGGGGGGGGGGGGGG"]) {
      assert(!JSON.stringify(list).includes(id), "the feedback and complaints forms aren't offered");
      assertEquals((await call("GET", `/staff/dashboard/airtable/${REG_BASE}/${id}`, "tok_field_officer")).status, 404, "nor opened by address");
      assertEquals((await call("GET", `/me/airtable/${REG_BASE}/${id}`, "tok_me")).status, 200, "M&E still has them");
    }

    const at = (q = "", tok = "tok_field_officer") => call("GET", `/staff/dashboard/airtable/${QEP_BASE}/tblAAAAAAAAAAAAAA${q}`, tok);
    const both = await at("?country=both");
    assertEquals(both.status, 200, JSON.stringify(both.json));
    assertEquals([both.json.records, both.json.fields.map((f: any) => f.name)], [4, ["Country", "Training status", "County", "Amount", "Training date"]]);
    const kenya = (await at("?country=Kenya")).json;
    assertEquals([kenya.records, kenya.fields.find((f: any) => f.name === "Amount").number.sum], [3, 600]);
    for (const text of [JSON.stringify(both.json), JSON.stringify(kenya)]) {
      for (const no of ["Secret", "secret@", "2547", "777", "preview"]) assert(!text.includes(no), no);
    }
    assertEquals((await call("GET", `/staff/dashboard/airtable/${QEP_BASE}/tblBBBBBBBBBBBBBB`, "tok_me")).status, 200, "an old form opens too");
    assertEquals((await call("GET", `/staff/dashboard/airtable/${OTHER}/tblAAAAAAAAAAAAAA`, "tok_me")).status, 404, "another base");
    assertEquals((await call("GET", `/staff/dashboard/airtable/${OTHER}/tblCCCCCCCCCCCCCC`, "tok_me")).status, 404, "no such form");
    assertEquals((await call("GET", "/staff/dashboard/airtable/appYYYYYYYYYYYYYY/tblAAAAAAAAAAAAAA", "tok_me")).status, 404, "a base not shared");
    assertEquals((await call("GET", "/staff/dashboard/airtable/nope/tblAAAAAAAAAAAAAA", "tok_me")).status, 400);
    for (const tok of ["tok_teacher", "tok_school_leader"]) assertEquals((await at("", tok)).status, 403, tok);
  } finally {
    globalThis.fetch = real;
    Deno.env.delete("AIRTABLE_TOKEN");
    clearAirtableCache();
  }
});

Deno.test("Airtable: a programme's indicators, as its monitoring dashboard shows them", async () => {
  const fields: TableInfo["fields"] = [F("f1", "Session ID", "formula"), F("f2", "School ID", "multipleRecordLinks"), F("f3", "Country", "multipleLookupValues"),
    { ...F("f4", "Gender", "singleSelect"), choices: ["Male", "Female"] }, { ...F("f5", "Training status", "singleSelect"), choices: ["Completed", "Ongoing"] },
    { ...F("f6", "Quarter", "singleSelect"), choices: ["Q1", "Q2", "Q3", "Q4"] }];
  const table: TableInfo = { id: "tblT", name: "L-Teachers Training Participation", primaryFieldId: "f1", fields };
  const rec = (school: string, country: string, gender: string | null, status: string, q: string) =>
    ({ id: `r${Math.random()}`, createdTime: "", fields: { f2: [school], f3: [country], ...(gender ? { f4: gender } : {}), f5: status, f6: q } });
  const records = [rec("Aitong", "Kenya", "Female", "Completed", "Q2"), rec("Aitong", "Kenya", "Male", "Ongoing", "Q1"),
    rec("Ositeti", "Kenya", null, "Ongoing", "Q2"), rec("Adarsha", "Nepal", "Female", "Completed", "Q3")];
  const ind = indicatorFrom(INDICATORS.find((i) => i.code === "OUT 007")!, table, records);
  assertEquals(ind.figures.map((g) => g.value), [3, 4, 2], "schools (different ones), teachers attending, teachers completing");
  assertEquals(ind.missing, []);
  const status = ind.charts.find((ch) => ch!.title === "Teachers' training status")!;
  assertEquals(status.rows, [{ label: "Completed", values: [2] }, { label: "Ongoing", values: [2] }]);
  const done = ind.charts.find((ch) => ch!.title === "Teachers completing training, by gender")!;
  assertEquals([done.rows, done.records], [[{ label: "Female", values: [2] }], 2], "only those who completed");
  const gender = ind.charts.find((ch) => ch!.title === "Teachers attending training, by gender")!;
  assertEquals([gender.rows.map((r) => r.label), gender.blank], [["Male", "Female"], 1], "in the field's own order; a blank counted apart");
  const quarter = ind.charts.find((ch) => ch!.kind === "columns")!;
  assertEquals([quarter.series, quarter.rows], [["Completed", "Ongoing"], [{ label: "Q1", values: [0, 1] }, { label: "Q2", values: [1, 1] }, { label: "Q3", values: [1, 0] }]]);

  const kenya = indicatorFrom(INDICATORS.find((i) => i.code === "OUT 007")!, table, filterRecords(table, records, { country: "Kenya" }).records);
  assertEquals(kenya.figures.map((g) => g.value), [2, 3, 1], "one country");

  const results: TableInfo = { id: "tblR", name: "Learner Assessment (School Results)", primaryFieldId: "f1", fields: [F("f1", "Assessment ID", "formula"), F("f2", "School", "multipleRecordLinks"),
    { ...F("f3", "Learning Area", "singleSelect"), choices: ["English", "Mathematics"] }, { ...F("f4", "Term", "singleSelect"), choices: ["Term 1", "Term 2"] },
    F("f5", "L4. Exceeding", "percent"), F("f6", "L3. Meeting", "percent"), F("f7", "L2. Approaching", "percent"), F("f8", "L1. Below", "percent")] };
  const res = (area: string, term: string, l4: number, l3: number, l2: number, l1: number) => ({ id: `r${Math.random()}`, createdTime: "", fields: { f2: ["A"], f3: area, f4: term, f5: l4, f6: l3, f7: l2, f8: l1 } });
  const a = indicatorFrom(INDICATORS.find((i) => i.code === "OC 009 & 010")!, results, [res("English", "Term 1", 0.1, 0.2, 0.3, 0.4), res("English", "Term 2", 0.2, 0.3, 0.3, 0.2), res("Mathematics", "Term 1", 0, 0.1, 0.4, 0.5)]);
  assertEquals(a.figures.map((g) => g.value), [1, 15, 0], "the average share at L4, literacy and numeracy apart");
  assertEquals(a.charts[0]!.rows, [{ label: "Term 1", values: [10, 20, 30, 40] }, { label: "Term 2", values: [20, 30, 30, 20] }]);
  assertEquals(a.charts[0]!.good, [true, false, false, false]);

  freshWorld();
  const none = await call("GET", "/me/airtable/indicators/QEP", "tok_me");
  assertEquals([none.status, none.json.configured], [200, false], "not taken for a base id");
  assertEquals((await call("GET", "/me/airtable/indicators/QEP", "tok_teacher")).status, 403);
});
