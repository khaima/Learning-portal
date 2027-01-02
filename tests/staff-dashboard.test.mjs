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

test("programme impact: still has Kobo beside the portal's charts", () => {
  const html = hubHtml(D, opts);
  for (const s of ["Kobo submissions counted", "Kobo surveys", "Kobo submissions by county", "Visits to schools, and the Kobo submissions sent"]) assert.ok(html.includes(s), s);
});
