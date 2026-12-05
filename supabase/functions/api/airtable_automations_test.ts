/**
 * The M&E Airtable account's automations (GET /me/airtable-automations;
 * airtable-automations-ui.js): a snapshot whose totals add up, for whoever
 * may see M&E results.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { call, freshWorld } from "./test_world.ts";
import { AUTOMATIONS, BASES } from "./airtable_automations.ts";

Deno.test("Airtable automations: every row is in a known base, with a unique id", () => {
  const names = new Set(BASES.map((b) => b.name));
  for (const r of AUTOMATIONS) assert(names.has(r.base), `${r.id}: unknown base ${r.base}`);
  assertEquals(new Set(AUTOMATIONS.map((r) => r.id)).size, AUTOMATIONS.length, "ids are unique");
  for (const r of AUTOMATIONS) assert(r.on || r.flag, `${r.id}: an automation that's off is flagged`);
});

Deno.test("Airtable automations: M&E reads the snapshot, and its totals add up", async () => {
  freshWorld();
  const res = await call("GET", "/me/airtable-automations", "tok_me");
  assertEquals(res.status, 200, JSON.stringify(res.json).slice(0, 300));
  const d = res.json;
  assertEquals(d.totals.total, AUTOMATIONS.length);
  assertEquals(d.totals.on + d.totals.off, d.totals.total);
  assertEquals(d.bases.reduce((t: number, b: { total: number }) => t + b.total, 0), d.totals.total, "the bases add up");
  assertEquals(d.reaches.reduce((t: number, b: { total: number }) => t + b.total, 0), d.totals.total, "what they reach adds up");
  assertEquals(d.sections.reduce((t: number, b: { total: number }) => t + b.total, 0), d.totals.total, "the sections add up");
  assertEquals(d.bases.find((b: { name: string }) => b.name === "SDP")?.total, 0, "a base with none is still listed");
  assert(/^\d{4}-\d{2}-\d{2}$/.test(d.snapshotDate));
});

Deno.test("Airtable automations: only those who may see M&E results", async () => {
  freshWorld();
  assertEquals((await call("GET", "/me/airtable-automations", "tok_super_admin")).status, 200);
  for (const tok of ["tok_admin", "tok_education_team", "tok_field_officer", "tok_teacher", "tok_school_leader"]) {
    assertEquals((await call("GET", "/me/airtable-automations", tok)).status, 403, tok);
  }
  assertEquals((await call("GET", "/me/airtable-automations")).status, 401, "signed out");
});
