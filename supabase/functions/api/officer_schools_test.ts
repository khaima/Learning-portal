/**
 * The Education Team gives field officers their schools (3 December 2026):
 * some schools, a whole county, or all schools — for field officers only.
 * A field officer fills field returns for the schools they are given.
 *
 *   cd supabase/functions/api
 *   deno test --allow-env --allow-read --config deno.json officer_schools_test.ts
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { call, twoCounties } from "./test_world.ts";
import { placeScopeFor } from "./scope.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
const EDU = "tok_education_team";
const mySchools = async () => (await call("GET", "/schools", "tok_field_officer")).json.schools.map((s: Row) => s.id).sort();

Deno.test("scope: a field officer with an open 'all' row sees every school", () => {
  const all = placeScopeFor({ role: "field_officer" }, [{ scope_type: "all", county: null, school_id: null }], []);
  assertEquals([all.global, all.label], [true, "All schools"]);
  const ended = placeScopeFor({ role: "field_officer" }, [{ scope_type: "all", ended_at: "2026-12-01" }], []);
  assertEquals(ended.global, false, "an ended 'all' gives nothing");
});

Deno.test("the Education Team sees the field officers page and can assign one school", async () => {
  twoCounties();
  const res = await call("GET", "/field-officers", EDU);
  assertEquals(res.status, 200, JSON.stringify(res.json));
  const fo = res.json.officers.find((o: Row) => o.id === "field_officer-id");
  assertEquals([fo.canEdit, fo.all, res.json.canGiveAll], [true, false, true]);
  const put = await call("PUT", "/users/field_officer-id/scope", EDU, { counties: [], schoolIds: ["sch_3"] });
  assertEquals(put.status, 200, JSON.stringify(put.json));
  assertEquals(await mySchools(), ["sch_3"], "only the Meru school now");
});

Deno.test("all schools: every school, now and later; taken away, nothing — kept and audited", async () => {
  const db = twoCounties();
  assertEquals(await mySchools(), ["sch_1", "sch_2"], "all of Narok to begin with");
  const put = await call("PUT", "/users/field_officer-id/scope", EDU, { all: true });
  assertEquals(put.status, 200, JSON.stringify(put.json));
  assertEquals(put.json.scope, { global: true, label: "All schools" });
  assertEquals(await mySchools(), ["sch_1", "sch_2", "sch_3"], "Meru's school too");
  const open = db.staff_scopes.filter((r) => r.profile_id === "field_officer-id" && !r.ended_at);
  assertEquals(open.map((r) => r.scope_type), ["all"], "Narok is ended, not kept alongside");
  const log = db.audit_log.filter((a) => a.action === "scope.changed").pop();
  assertEquals(log?.details?.added, ["All schools"]);

  const list = await call("GET", "/field-officers", EDU);
  const fo = list.json.officers.find((o: Row) => o.id === "field_officer-id");
  assertEquals([fo.all, fo.covers], [true, 3]);
  assertEquals(list.json.schools.find((s: Row) => s.id === "sch_3").officers[0].via, "all");

  // Saving again changes nothing.
  assertEquals((await call("PUT", "/users/field_officer-id/scope", EDU, { all: true })).json.added, 0);
  // Taken away: nothing left, and the 'all' row is ended, not deleted.
  await call("PUT", "/users/field_officer-id/scope", EDU, { counties: [], schoolIds: [] });
  assertEquals(await mySchools(), []);
  assert(db.staff_scopes.some((r) => r.scope_type === "all" && r.ended_at), "kept, ended");
});

Deno.test("all schools: field officers only, never mixed with a list, and not from a narrowed account", async () => {
  const db = twoCounties();
  assertEquals((await call("PUT", "/users/field_officer-id/scope", EDU, { all: true, counties: ["Meru"] })).status, 400);
  assertEquals((await call("PUT", "/users/education_team-id/scope", "tok_super_admin", { all: true })).status, 400, "not for the Education Team");
  // The Education Team narrowed to Meru can give Meru's school, not all schools.
  db.staff_scopes.push({ id: "scp_edu", profile_id: "education_team-id", scope_type: "county", county: "Meru", school_id: null, note: "", created_at: new Date().toISOString(), created_by: null, ended_at: null, ended_by: null });
  db.profiles.find((p) => p.id === "field_officer-id")!.county = "Meru";
  assertEquals((await call("GET", "/field-officers", EDU)).json.canGiveAll, false);
  assertEquals((await call("PUT", "/users/field_officer-id/scope", EDU, { all: true })).status, 403);
});

Deno.test("the Education Team sets field officers' schools only — not anyone else's scope", async () => {
  twoCounties();
  for (const id of ["admin-id", "me-id", "teacher-id", "school_leader-id", "education_team-id"]) {
    const res = await call("PUT", `/users/${id}/scope`, EDU, { counties: ["Narok"] });
    assert(res.status === 403 || res.status === 404, `${id}: ${res.status}`);
  }
  for (const role of ["field_officer", "teacher", "school_leader", "me"]) {
    assertEquals((await call("PUT", "/users/field_officer-id/scope", `tok_${role}`, { all: true })).status, 403, role);
  }
});
