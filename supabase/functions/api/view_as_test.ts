/**
 * Switching view (X-HPF-View-As, POST /me/view-as): an administrator sees the
 * portal as a teacher, school head or learner — viewing only — or works as a
 * field officer in their own name. Nobody else can switch, and every switch
 * is in the audit log.
 *
 *   cd supabase/functions/api
 *   deno test --allow-env --allow-read --config deno.json view_as_test.ts
 */
import { assertEquals } from "jsr:@std/assert@1";
import { call, freshWorld, SCHOOL } from "./test_world.ts";

const as = (role: string) => ({ "x-hpf-view-as": role });

Deno.test("view as: an administrator works as a field officer, in their own name", async () => {
  const db = freshWorld();
  assertEquals((await call("POST", "/me/view-as", "tok_admin", { role: "field_officer" })).status, 200);
  const me = (await call("GET", "/me", "tok_admin", undefined, as("field_officer"))).json.profile;
  assertEquals([me.role, me.id, me.viewingAs?.self], ["field_officer", "admin-id", true]);
  const visit = await call("POST", "/field-reports", "tok_admin", { schoolId: SCHOOL.id, visitType: "ICT", responses: [], clientRef: "ref-admin-001" }, as("field_officer"));
  assertEquals(visit.status, 200, JSON.stringify(visit.json));
  assertEquals(db.field_reports.at(-1)?.officer_id, "admin-id", "recorded as the administrator, not an officer");
  assertEquals((await call("GET", "/field-officers", "tok_admin", undefined, as("field_officer"))).status, 403, "no administrator powers meanwhile");
  assertEquals((await call("GET", "/field-officers", "tok_admin")).status, 200, "back to them without the header");
});

Deno.test("view as: a teacher, school head or learner is viewing only", async () => {
  freshWorld();
  const t = await call("GET", "/me", "tok_super_admin", undefined, as("teacher"));
  assertEquals([t.status, t.json.profile.role, t.json.profile.viewingAs?.self, t.json.profile.viewingAs?.by], [200, "teacher", false, "super_admin person"]);
  const h = await call("GET", "/me", "tok_admin", undefined, as("school_leader"));
  assertEquals([h.status, h.json.profile.role], [200, "school_leader"]);
  const l = await call("GET", "/me", "tok_admin", undefined, as("learner"));
  assertEquals([l.status, l.json.profile.role, l.json.profile.viewingAs?.role], [200, "learner", "learner"]);
  const w = await call("POST", "/field-reports", "tok_admin", { schoolId: SCHOOL.id, visitType: "ICT", responses: [] }, as("teacher"));
  assertEquals([w.status, w.json.viewOnly], [403, true]);
});

Deno.test("view as: only administrators can switch", async () => {
  freshWorld();
  for (const tok of ["tok_teacher", "tok_education_team", "tok_field_officer", "tok_me"]) {
    assertEquals((await call("GET", "/me", tok, undefined, as("learner"))).status, 403, tok);
    assertEquals((await call("POST", "/me/view-as", tok, { role: "learner" })).status, 403, tok);
  }
  assertEquals((await call("GET", "/me", "tok_admin", undefined, as("super_admin"))).status, 400, "only to the four views");
  assertEquals((await call("GET", "/me", "hpl_learnertoken", undefined, as("teacher"))).json.profile.role, "learner", "a learner's own session ignores it");
});

Deno.test("view as: each switch is in the audit log", async () => {
  const db = freshWorld();
  await call("POST", "/me/view-as", "tok_admin", { role: "teacher" });
  await call("POST", "/me/view-as", "tok_admin", { role: null });
  assertEquals(db.audit_log.filter((e) => String(e.action).startsWith("view_as.")).map((e) => e.action), ["view_as.started", "view_as.ended"]);
});
