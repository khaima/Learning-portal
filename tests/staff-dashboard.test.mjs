// The Staff dashboard's parts (hub-ui.js): Kobo on its own, and the portal without it. Run with `npm test`.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// The modules set up the page as they load: a stand-in that accepts anything is enough here.
const page = new Proxy(function () {}, {
  get: (_, k) => (k === "then" ? undefined : k === Symbol.iterator ? function* () {} : k === Symbol.toPrimitive ? () => "" : page),
  set: () => true, apply: () => page,
});
globalThis.document = page;
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => page;
globalThis.setInterval = () => 0; // the page's own timers would keep the test running
globalThis.location ??= new URL("http://localhost/");
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
// Loaded through Vite: config.js reads the settings the build puts in.
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error" });
after(() => vite.close());
const { hubHtml, koboHtml } = await vite.ssrLoadModule("/hub-ui.js");

const D = {
  scope: { label: "Whole programme" },
  impact: {
    executive: { activeUsers: { total: 30, learners: 20, staff: 10 } }, reach: { summary: { schoolsReached: 4 }, learnersByCounty: [{ label: "Meru", value: 40 }] },
    fieldOps: {
      visits: { visits: 9, officersReporting: 2, byType: [{ label: "Coaching", visits: 9, schools: 4 }] }, visitsByMonth: [{ label: "2026-11", value: 4 }, { label: "2026-12", value: 5 }],
      kobo: { totalSubmissions: 731, counted: 642, needsReview: 89, schoolsCovered: 17, byMonth: [{ label: "2026-11", value: 300 }, { label: "2026-12", value: 342 }],
        byCounty: [{ label: "Narok", value: 642 }], forms: [{ title: "Classroom <observation>", submissions: 731, counted: 642 }] },
    },
  },
  results: null, insights: null,
};
const opts = { canOpen: () => false, via: "staff-dashboard" };

test("staff dashboard: the portal's part has none of Kobo's charts or figures", () => {
  const html = hubHtml(D, { ...opts, kobo: false });
  assert.doesNotMatch(html, /kobo/i);
  assert.match(html, /Field work, month by month/);
  assert.match(html, /Field visits by type/);
});

test("staff dashboard: Kobo's part has its totals, months, surveys and counties, and nothing of the portal's", () => {
  const html = koboHtml(D, opts);
  for (const s of ["731", "642", "89", "17", "Kobo submissions, month by month", "Kobo surveys", "Kobo submissions by county", "Narok"]) assert.ok(html.includes(s), s);
  for (const s of ["Field visits", "Learners by county", "Average mark", "Coaching"]) assert.ok(!html.includes(s), s);
  assert.ok(!html.includes("<observation>"), "a survey's title is text, never markup");
});

test("staff dashboard: one Kobo form on its own", () => {
  const d = structuredClone(D);
  d.impact.fieldOps.kobo.surveys = [{ title: "School <facilities>", totalSubmissions: 55, counted: 44, needsReview: 11, schoolsCovered: 6, byMonth: [{ label: "2026-12", value: 44 }], byCounty: [{ label: "Kilifi", value: 44 }] }];
  const html = koboHtml(d, { ...opts, survey: 0 });
  for (const s of ["55", "44", "11", "Kilifi", "School &lt;facilities&gt;"]) assert.ok(html.includes(s), s);
  for (const s of ["731", "Narok", "Classroom"]) assert.ok(!html.includes(s), `another form's: ${s}`);
});

test("staff dashboard: one Airtable form: a chart per question, nothing to click", async () => {
  const { staffFormHtml } = await vite.ssrLoadModule("/airtable-automations-ui.js");
  const choice = { id: "f1", name: "Training status", type: "singleSelect", kind: "choice", filled: 9, multi: false, choices: { values: [{ label: "Completed", value: 6 }, { label: "Ongoing", value: 3 }], other: 0, distinct: 2 } };
  const ranked = { ...choice, id: "f2", name: "County", choices: { values: ["A", "B", "C", "D", "E", "F", "G"].map((label, i) => ({ label, value: 9 - i })), other: 0, distinct: 7 } };
  const html = staffFormHtml({ table: { id: "t", name: "Trainings <1>" }, records: 9, truncated: false, cap: 3000, added: [{ label: "2026-05", value: 9 }], fields: [choice, ranked],
    country: { picked: "Kenya", field: { id: "c", name: "Country" }, counts: { Kenya: 9, Nepal: 2, neither: 0 }, of: 11 } }, "Kenya");
  for (const s of ["Trainings &lt;1&gt;", "Completed", "Ongoing", "Totals only"]) assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, /data-at-value|data-drill|show only these|<button/);
});

test("programme impact: still has Kobo beside the portal's charts", () => {
  const html = hubHtml(D, opts);
  for (const s of ["Kobo submissions counted", "Kobo surveys", "Kobo submissions by county", "Visits to schools, and the Kobo submissions sent"]) assert.ok(html.includes(s), s);
});
