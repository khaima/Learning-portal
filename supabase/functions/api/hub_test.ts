/**
 * Programme impact, the M&E hub (GET /me/hub; hub-ui.js): every dashboard's
 * figures in one read, within the caller's area.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { assign, call, freshWorld, twoCounties, type Row } from "./test_world.ts";

Deno.test("the hub: every dashboard's figures, the term's results and the findings, in one read", async () => {
  freshWorld();
  const res = await call("GET", "/me/hub", "tok_me");
  assertEquals(res.status, 200, JSON.stringify(res.json).slice(0, 300));
  const d = res.json;
  for (const k of ["executive", "reach", "learning", "teachers", "fieldOps", "resources"]) assert(k in d.impact, `impact.${k}`);
  assert(d.results && !d.results.error, JSON.stringify(d.results));
  assertEquals(d.results.kpis.map((k: Row) => k.key),
    ["learners", "participation", "teachers_trained", "teachers_digital", "schools_supported", "assessment", "teacher_resources"]);
  assert(Array.isArray(d.results.schools), "each school's figures, for the table and the dots");
  assert(d.insights && !d.insights.error, "what the figures say");
  assertEquals(d.scope.label, "All counties and schools");
  // The same figures as the dashboards it gathers.
  const impact = (await call("GET", "/impact", "tok_me")).json;
  assertEquals([d.impact.executive.schools, d.impact.executive.learners], [impact.executive.schools, impact.executive.learners]);
});

Deno.test("the hub: only M&E and the Super Admin; within the caller's area, narrowed to a county when asked", async () => {
  const db = twoCounties();
  for (const tok of ["tok_education_team", "tok_admin", "tok_field_officer", "tok_school_leader", "tok_teacher", "hpl_learnertoken"]) {
    assertEquals((await call("GET", "/me/hub", tok)).status, 403, tok);
  }
  const all = (await call("GET", "/me/hub", "tok_super_admin")).json;
  const meru = (await call("GET", "/me/hub?county=Meru", "tok_super_admin")).json;
  assertEquals(meru.scope.label, "Meru County");
  assertEquals(meru.impact.executive.schools, 1);
  assert(all.impact.executive.schools > meru.impact.executive.schools);
  assertEquals(meru.results.targets, null, "targets are the whole programme's: never on one county's figures");
  // M&E narrowed to Meru sees Meru, whatever it asks for.
  assign(db, "me-id", [{ county: "Meru" }]);
  const mine = (await call("GET", "/me/hub", "tok_me")).json;
  assertEquals([mine.impact.executive.schools, mine.scope.label], [1, "Meru County"]);
  assertEquals((await call("GET", "/me/hub?county=Narok", "tok_me")).json.impact.executive.schools, 0, "not another county's");
});

Deno.test("the Staff dashboard: a programme's own field visits and Kobo surveys; Nepal has only Airtable's", async () => {
  const db = twoCounties();
  const all = (await call("GET", "/staff/dashboard", "tok_me")).json;
  assertEquals([all.programme, all.country, all.sections.includes("results")], ["ALL", "Kenya", true]);
  const inf = (await call("GET", "/staff/dashboard?programme=inf", "tok_me")).json;
  assertEquals([inf.programme, inf.sections], ["INF", ["field", "kobo"]]);
  assertEquals(inf.results, null, "the learning results are QEP's");
  const types = (v: Row) => (v.impact.fieldOps.visits.byType as Row[]).filter((t) => t.visits).map((t) => t.label);
  for (const t of types(inf)) assertEquals(t, "Infrastructure");
  for (const t of types((await call("GET", "/staff/dashboard?programme=QEP", "tok_me")).json)) assert(!["Infrastructure", "MEP"].includes(t), t);
  const nepal = (await call("GET", "/staff/dashboard?country=Nepal", "tok_me")).json;
  assertEquals([nepal.country, nepal.sections, nepal.impact], ["Nepal", [], null]);
  assertEquals((await call("GET", "/staff/dashboard?programme=nonsense", "tok_me")).json.programme, "ALL");
  void db;
  // Without the Airtable token: said, not an error.
  const at = await call("GET", "/staff/dashboard/airtable?programme=QEP", "tok_field_officer");
  assertEquals([at.status, at.json.configured], [200, false]);
});

Deno.test("the programme dashboard: every HPF staff role, the whole programme, totals only", async () => {
  const db = twoCounties();
  for (const tok of ["tok_school_leader", "tok_teacher", "hpl_learnertoken"]) {
    assertEquals((await call("GET", "/staff/dashboard", tok)).status, 403, tok);
  }
  // A field officer and an M&E officer narrowed to Meru still see the whole programme here.
  assign(db, "me-id", [{ county: "Meru" }]);
  const hub = (await call("GET", "/me/hub", "tok_super_admin")).json;
  for (const tok of ["tok_super_admin", "tok_admin", "tok_education_team", "tok_me", "tok_field_officer"]) {
    const res = await call("GET", "/staff/dashboard", tok);
    assertEquals(res.status, 200, tok);
    const d = res.json;
    assertEquals([d.viewOnly, d.scope.label], [true, "Whole programme"], tok);
    assertEquals(d.impact.executive.schools, hub.impact.executive.schools, tok);
    assert(d.results && !d.results.error, tok);
    for (const k of ["totalSubmissions", "counted", "byCounty", "byMonth", "forms"]) assert(k in d.impact.fieldOps.kobo, `kobo.${k}`);
    // No names of people, no Kobo sync details, no data-quality lists.
    const text = JSON.stringify(d);
    for (const name of ["Kid One", "Kid B", "Second Teacher", "Teacher B", "Head B", "@test.org"]) assert(!text.includes(name), `${tok}: ${name}`);
    assert(!("dataCollection" in d.impact), "no data-quality lists");
    for (const f of d.impact.fieldOps.kobo.forms) assertEquals(Object.keys(f).sort(), ["counted", "submissions", "title"]);
    // Survey by survey, for the picker: the same totals, adding up to the whole.
    const k = d.impact.fieldOps.kobo;
    assertEquals(k.surveys.map((s: Row) => s.title), k.forms.map((f: Row) => f.title));
    for (const s of k.surveys) assertEquals(Object.keys(s).sort(), ["byCounty", "byMonth", "counted", "needsReview", "schoolsCovered", "title", "totalSubmissions"]);
    for (const key of ["totalSubmissions", "counted", "needsReview"]) assertEquals(k.surveys.reduce((t: number, s: Row) => t + Number(s[key]), 0), k[key], key);
  }
  const meru = (await call("GET", "/staff/dashboard?county=Meru", "tok_field_officer")).json;
  assertEquals([meru.scope.label, meru.impact.executive.schools], ["Meru County", 1]);
});
