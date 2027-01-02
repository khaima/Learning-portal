/* ============================================================
   HPF Digital Learning Portal — the M&E Airtable dashboard
   (GET /me/airtable…, airtable.ts; GET /me/airtable-automations,
   airtable_automations.ts).

   Two filters, one under the other: a country (Kenya, Nepal or both),
   then a programme (QEP, Infrastructure, MEP, SDP, the shared
   registries — any other base the token sees is a programme of its own).

   Overview: each programme's headline figures for the country picked
   and, with both countries, a bar per figure split Kenya / Nepal. A
   figure opens its table.
   A programme: its figures, its tables (archived ones tucked away),
   and the table picked drawn field by field for the country picked —
   with both countries every choice is split Kenya / Nepal. Picking a
   bar narrows the table to that value (and the "×" on its chip widens
   it again). Automations: the snapshot of the account's automations.

   A programme with indicators (QEP) opens on its indicator dashboard,
   laid out as its MONITORING DASHBOARD in Airtable: per indicator, its
   code, definition, headline figures and charts, each explained; its
   tables are a click away.

   Each chart is named after its form and question ("Teachers trained by
   county", "Leaders' training status"), and says in a sentence what its
   numbers show, worked out from the data (9 December 2026).

   The picks are remembered on this device. Airtable is only read.
   Without the AIRTABLE_TOKEN secret the page says how to add it, and
   shows the automations alone. Loaded the first time the page opens
   (console.js).
   ============================================================ */
import { apiGet } from "./api.js";
import { barList, bulletList, columnChart, donut, groupedBars, histogram, lineChart, stackRows, trendOrBars } from "./charts.js";
import { esc, skeleton, errorState, emptyState, filteredEmpty, friendlyError } from "./util.js";

/* Colour (app.css, .at-viz): one fixed pair for the two countries, wherever they are compared,
   and one quiet accent per programme for its single-measure charts — so a colour always means
   the same thing, and no chart carries more than two. */
const KE = "var(--at-ke)", NP = "var(--at-np)";
const ONOFF = [{ label: "On", colour: KE }, { label: "Off", colour: "var(--paper-sunk)" }];
const BY_COUNTRY = [{ label: "Kenya", colour: KE }, { label: "Nepal", colour: NP }];
const COUNTRY_SERIES = [{ label: "Kenya" }, { label: "Nepal" }];
const HUE = { QEP: "var(--at-qep)", INF: "var(--at-inf)", MEP: "var(--at-mep)", SDP: "var(--at-sdp)", REG: "var(--at-reg)" };
/** A programme's accent, carried down to every chart inside it. */
const hue = (code) => ` style="--chart-1:${HUE[code] || "var(--at-reg)"};--at-hue:${HUE[code] || "var(--at-reg)"}"`;
const n = (v) => Number(v || 0).toLocaleString();
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (ym) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString([], { month: "short", year: "numeric", timeZone: "UTC" });
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
/** 950, 12.5K, 1.2M: an axis edge that fits beside its neighbours. */
const short = (v) => Number(v).toLocaleString(undefined, { notation: "compact", maximumFractionDigits: 1 });
const shortMonth = (ym) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString([], { month: "short", year: "numeric", timeZone: "UTC" });
const MONTHS = 36;
/** Counts by month as a line: every month from the first to the last (one with none is 0, so
    the steps are even), the last three years at most, and six or seven dates along the axis. */
function monthRun(list) {
  const have = new Map((list || []).map((m) => [m.label, m.value]));
  const keys = [...have.keys()].sort();
  const run = [];
  if (keys.length) {
    let [y, m] = keys[0].split("-").map(Number);
    const [ly, lm] = keys.at(-1).split("-").map(Number);
    while (y < ly || (y === ly && m <= lm)) {
      const k = `${y}-${String(m).padStart(2, "0")}`;
      run.push({ label: shortMonth(k), full: month(k), value: have.get(k) ?? 0 });
      if (++m > 12) { m = 1; y++; }
    }
  }
  const pts = run.slice(-MONTHS);
  return { pts, cut: run.length - pts.length, earlier: run.slice(0, run.length - pts.length).reduce((t, p) => t + p.value, 0) };
}
/** Counts by month, drawn as an analyst would: one month is a figure, a short run is columns
    to compare, a longer one a line for the direction. */
function monthsChart(list, opts, say = "") {
  const { pts, cut, earlier } = monthRun(list);
  if (!pts.length) return trendOrBars([], opts);
  const total = pts.reduce((t, p) => t + p.value, 0);
  if (pts.length === 1) return `${why("Figure", say || "Everything falls in one month, so there is no trend to draw.")}<p class="at-figs"><span><b>${esc(n(total))}</b> ${esc(`in ${pts[0].full}`)}</span></p>`;
  if (pts.length <= 6) return `${why("Columns by month", say || `${pts.length} months: side by side they compare at a glance.`)}${columnChart(pts, { ...opts, time: true })}`;
  const step = Math.ceil(pts.length / 6);
  const ticks = pts.map((_, i) => i).filter((i) => i % step === 0 && pts.length - 1 - i >= step / 2).concat(pts.length - 1);
  return `${why("Trend line", say || `${pts.length} months in a row: a line shows the direction better than ${pts.length} columns.`)}${lineChart(pts, { ...opts, ticks })}${
    cut ? `<p class="chart-note">${esc(`The last ${MONTHS} months; ${n(earlier)} earlier records are left out of the line.`)}</p>` : ""}`;
}
const TYPE = {
  singleLineText: "Short text", multilineText: "Long text", richText: "Rich text", singleSelect: "Single choice", multipleSelects: "Multiple choice",
  number: "Number", currency: "Currency", percent: "Percent", rating: "Rating", duration: "Duration", count: "Count", autoNumber: "Auto number",
  date: "Date", dateTime: "Date and time", createdTime: "Created time", lastModifiedTime: "Last modified", checkbox: "Checkbox",
  multipleRecordLinks: "Link to records", multipleLookupValues: "Lookup", rollup: "Rollup", formula: "Formula", multipleAttachments: "Attachments",
  email: "Email", phoneNumber: "Phone", url: "URL", singleCollaborator: "Person", multipleCollaborators: "People", createdBy: "Created by",
  lastModifiedBy: "Last modified by", barcode: "Barcode", button: "Button", externalSyncSource: "Sync source", aiText: "AI text",
};
const typeName = (t) => TYPE[t] || t;

const STORE = "hpf.airtable.picks";
const loadPicks = () => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { return {}; } };
const savePicks = (s) => { try { localStorage.setItem(STORE, JSON.stringify({ country: s.country, project: s.project, table: s.table, pview: s.pview })); } catch { /* private mode */ } };

function tile(label, value, sub, warn = false) {
  return `<div class="stat-tile${warn ? " intel-warn" : ""}"><div class="s-label"><span class="s-title">${esc(label)}</span></div>
    <div class="s-num">${esc(typeof value === "number" ? n(value) : value)}</div><div class="s-sub">${esc(sub)}</div></div>`;
}
/** The kind of picture, and in a few words why an analyst would pick it for this data. */
/** Colour by the job it does (dataviz): a category with no order gets its own hue, in a fixed
    order (the field's options as set in Airtable), never cycled; an ordered step is the programme's
    hue, light to dark; a ninth category is "Other". */
const CAT = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `var(--at-c${i})`);
const OTHER = "var(--neutral)";
const catOf = (f, label, i) => { const at = f?.order?.indexOf(label) ?? -1; const k = at >= 0 ? at : i; return k < CAT.length ? CAT[k] : OTHER; };
const step = (i, count) => `color-mix(in srgb, var(--chart-1) ${Math.round(count < 2 ? 100 : 48 + (52 * i) / (count - 1))}%, var(--paper-raised))`;
const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
const quarterOf = (label) => { const m = calendarAt(label); if (m == null) return null; const q = label.trim().match(/^q([1-4])/i); return q ? Number(q[1]) - 1 : Math.floor(((m % 100) - 1) / 3); };
const why = (type, reason) => `<p class="at-why"><span class="at-why-type">${esc(type)}</span><span class="at-says">${esc(reason)}</span></p>`;
const card = (title, body, wide = false) => `<div class="chart-card${wide ? " at-wide" : ""}"><h3 class="chart-subhead">${esc(title)}</h3>${body}</div>`;

/* ---- each chart named after its form and question, and what it shows said in a sentence ---- */

/** Who a table's records are, read from its name (the form): a teachers' training table holds
    teachers trained. single / many name the records, one / ones the people or things in them. */
const SUBJECTS = [
  [/teacher.*train|train.*teacher/i, "teacher trained", "teachers trained", "teacher", "teachers"],
  [/leader.*train|train.*leader/i, "leader trained", "leaders trained", "leader", "leaders"],
  [/teacher/i, "teacher", "teachers", "teacher", "teachers"],
  [/leader/i, "leader", "leaders", "leader", "leaders"],
  [/observation/i, "classroom observation", "classroom observations", "classroom observation", "classroom observations"],
  [/learners? participation/i, "learner taking part", "learners taking part", "learner", "learners"],
  [/parent/i, "parenting session", "parenting sessions", "session", "sessions"],
  [/exam/i, "exam result", "exam results", "result", "results"],
  [/school results/i, "school result", "school results", "school", "schools"],
  [/casel|\bsel\b/i, "SEL assessment", "SEL assessments", "assessment", "assessments"],
  [/assessment/i, "learner assessment", "learner assessments", "assessment", "assessments"],
  [/inspection/i, "inspection", "inspections", "inspection", "inspections"],
  [/review/i, "review", "reviews", "review", "reviews"],
  [/pipeline|scope line/i, "pipeline line", "pipeline lines", "pipeline line", "pipeline lines"],
  [/project/i, "project", "projects", "project", "projects"],
  [/activit/i, "activity", "activities", "activity", "activities"],
  [/contractor/i, "contractor", "contractors", "contractor", "contractors"],
  [/donor/i, "donor", "donors", "donor", "donors"],
  [/staff/i, "staff member", "staff members", "staff member", "staff members"],
  [/school/i, "school", "schools", "school", "schools"],
];
function subjectOf(tableName) {
  const hit = SUBJECTS.find(([re]) => re.test(tableName || ""));
  return hit ? { single: hit[1], many: hit[2], one: hit[3], ones: hit[4] }
    : { single: "record", many: "records", one: "record", ones: "records", generic: true };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const possessive = (s) => (/s$/i.test(s) ? `${s}'` : `${s}'s`);
const quote = (s) => `“${s}”`;
/** A question as it reads in a sentence: underscores spaced, a trailing "flag" dropped, lower case but for acronyms. */
const spoken = (name) => String(name).replace(/_+/g, " ").replace(/\s+flag$/i, "").replace(/\s+/g, " ").trim()
  .split(" ").map((w) => (/^[^a-z]*[A-Z][^a-z]*$/.test(w) ? w : w.toLowerCase())).join(" ");
const STATE_NAME = /status|stage|phase|progress|condition|milestone|schedule|complet/i;
const isFlag = (f) => f.kind === "number" && f.number?.exact?.length === 2 && f.number.exact.every((e) => e.label === "0" || e.label === "1");
const yesNo = (f) => f.kind === "choice" && f.choices.values.length > 0 && f.choices.values.every((v) => /^(yes|no)$/i.test(v.label.trim()));
/** A chart's title, from the form and the question: "Teachers trained by county", "Leaders' training status". */
function titleFor(f, s) {
  const q = spoken(f.name);
  if (f.type === "checkbox" || isFlag(f) || yesNo(f)) return `Share of ${s.many} marked ${quote(cap(q))}`;
  if (f.kind === "date") return `Number of ${s.many}, by ${q}`;
  if (f.kind === "number") return s.generic ? cap(q) : adds(f) ? `${cap(q)} per ${s.one}` : `${cap(q)} across ${s.ones}`;
  if (STATE_NAME.test(f.name)) return s.generic || new RegExp(`\\b${s.one}`, "i").test(q) ? cap(q) : `${cap(possessive(s.ones))} ${q}`;
  return `${cap(s.many)} by ${q}`;
}
/** "1 leader trained", "4 leaders trained". */
const count = (v, s) => `${n(v)} ${v === 1 ? s.single : s.many}`;
/** The blanks, when one record in ten or more leaves the question empty. */
const blanks = (f, records, s) => (records && (records - f.filled) / records >= 0.1
  ? ` ${n(records - f.filled)} of ${n(records)} ${s.ones} (${pct(records - f.filled, records)}%) leave it blank.` : "");
/** What a choice question's answers show: the leading answer and the next, each country's lead, the ends of a scale, the busiest month. */
function sayChoice(f, s, { split, scale, calendar, records }) {
  const vals = f.choices.values, of = f.filled || 1;
  const ranked = [...vals].sort((a, b) => b.value - a.value);
  const top = ranked[0];
  if (!top) return "Nobody has answered this yet.";
  // Answers level at the top are named together; "the fewest" only when one answer alone has the least.
  const level = ranked.filter((v) => v.value === top.value), low = ranked.at(-1);
  const lowAlone = ranked.length > 2 && low.value < top.value && ranked.filter((v) => v.value === low.value).length === 1;
  const names = (list, q = quote) => (list.length > 4 ? `${list.length} answers` : list.length === 1 ? q(list[0].label)
    : `${list.slice(0, -1).map((v) => q(v.label)).join(", ")} and ${q(list.at(-1).label)}`);
  let say;
  if (split) {
    const per = ["Kenya", "Nepal"].map((k) => {
      const tot = f.split.reduce((t, r) => t + (r[k] || 0), 0);
      const best = [...f.split].sort((a, b) => (b[k] || 0) - (a[k] || 0))[0];
      return tot ? `in ${k}, ${quote(best.label)} leads with ${n(best[k])} of ${n(tot)} (${pct(best[k], tot)}%)` : `${k} has none yet`;
    });
    say = `${cap(per[0])}; ${per[1]}.`;
  } else if (calendar || (scale && vals.every((v) => /^\d/.test(v.label.trim())))) {
    const ordered = inOrder(f, vals), last = ordered.at(-1), plain = (x) => x;
    say = level.length === ranked.length ? `Spread evenly: ${count(top.value, s)} in each of ${names(ordered, plain)}.`
      : `The most were in ${names(level, plain)}: ${count(top.value, s)}${level.length > 1 ? " each" : ""} (${pct(top.value, of)}%)${
        lowAlone ? `; the fewest in ${low.label} (${n(low.value)})` : ""}.${
        ordered.length > 2 && !level.includes(last) && !(lowAlone && last === low) ? ` The latest, ${last.label}, has ${n(last.value)}.` : ""}`;
  } else if (scale) {
    const ordered = inOrder(f, vals), first = ordered[0], end = ordered.at(-1);
    say = `${pct(end.value, of)}% of ${s.ones} are at ${quote(end.label)}, the end of the scale, and ${pct(first.value, of)}% at ${quote(first.label)}, the start.${
      top !== end && top !== first ? ` Most sit in between, at ${quote(top.label)} (${pct(top.value, of)}%).` : ""}`;
  } else if (ranked.length === 1) {
    say = `All ${count(top.value, s)} who answered say ${quote(top.label)}.`;
  } else if (level.length === ranked.length && !f.choices.other) {
    say = `Spread evenly: ${names(ranked)} have ${count(top.value, s)} each (${pct(top.value, of)}%).`;
  } else if (level.length > 1) {
    say = `${names(level)} are level at the top, with ${count(top.value, s)} each (${pct(top.value, of)}%).${
      lowAlone && !f.choices.other ? ` The fewest: ${quote(low.label)} (${n(low.value)}).` : ""}`;
  } else {
    const next = ranked[1];
    say = `${quote(top.label)} leads: ${count(top.value, s)} (${pct(top.value, of)}%), then ${quote(next.label)} with ${n(next.value)} (${pct(next.value, of)}%).${
      lowAlone && low !== next && !f.choices.other ? ` The fewest: ${quote(low.label)} (${n(low.value)}).` : ""}`;
    if (f.multi && vals.reduce((t, v) => t + v.value, 0) > f.filled) say += ` Some ${s.ones} have more than one answer, so the shares add up to more than 100%.`;
  }
  return say + blanks(f, records, s);
}
/** What a number question shows: the usual value, the range, the total where adding up means something, and a skew. */
function sayNumber(f, s, records) {
  const st = f.number;
  const u = f.type === "percent" || /%|percent/i.test(f.name) ? "%" : "";
  const v = (x) => `${short(x)}${u}`;
  if (st.min === st.max) return `Every ${s.one} has ${v(st.min)}.${blanks(f, records, s)}`;
  let say;
  if (st.exact?.length >= 2) {
    const mode = [...st.exact].sort((a, b) => b.value - a.value)[0], share = pct(mode.value, f.filled);
    say = `${share >= 50 ? `Most ${s.ones} (${n(mode.value)} of ${n(f.filled)}, ${share}%) answer` : `The most common answer, from ${n(mode.value)} of ${n(f.filled)} ${s.ones} (${share}%), is`} ${mode.label}${u}; answers run from ${v(st.min)} to ${v(st.max)}.`;
  } else {
    say = `${st.median != null ? `A typical ${s.one}: about ${v(st.median)}; answers` : "Answers"} run from ${v(st.min)} to ${v(st.max)}.`;
  }
  if (adds(f)) say += ` In total: ${short(st.sum)}.`;
  if (st.median != null && st.median > 0 && st.average > st.median * 1.4) say += ` A few large values pull the average up to ${v(st.average)}, well above the typical ${v(st.median)}.`;
  return say + blanks(f, records, s);
}
/** What counts by month show: how many, the busiest month, and the latest against the one before. */
function sayMonths(list, s) {
  const { pts } = monthRun(list);
  if (!pts.length) return "";
  const total = pts.reduce((t, p) => t + p.value, 0);
  if (pts.length === 1) return `All ${count(total, s)} fall in ${pts[0].full}.`;
  const peak = pts.reduce((a, b) => (b.value > a.value ? b : a)), last = pts.at(-1), prev = pts.at(-2);
  const move = last.value > prev.value ? "up from" : last.value < prev.value ? "down from" : "the same as";
  return `${count(total, s)} across ${pts.length} months. ${peak === last ? `The latest month, ${last.full}, is the busiest` : `The busiest was ${peak.full}, with ${n(peak.value)}; ${last.full} has`} ${
    peak === last ? `with ${n(last.value)},` : `${n(last.value)},`} ${move} ${n(prev.value)} in ${prev.full}.`;
}
/** How complete the table is: questions answered on every record, and the ones most often left blank. */
function sayFill(fields, records) {
  const full = fields.filter((f) => f.filled >= records).length;
  const gaps = fields.filter((f) => f.filled < records).sort((a, b) => a.filled - b.filled).slice(0, 2);
  return `${n(full)} of ${n(fields.length)} questions are answered on every record.${
    gaps.length ? ` Most often left blank: ${gaps.map((f) => `${quote(f.name)} (${pct(f.filled, records)}% filled)`).join(" and ")}.` : " Nothing is missing."}`;
}
/** One thin bar split Kenya / Nepal (read out, so it needn't be seen). */
const miniSplit = (k, p) => (k + p ? `<div class="at-mini" role="img" aria-label="${esc(`Kenya ${n(k)}, Nepal ${n(p)}`)}"><span style="flex:${k};background:${KE}"></span><span style="flex:${p};background:${NP}"></span></div>` : "");
const dot = (c) => `<i class="at-dot${c ? "" : " at-both"}"${c ? ` style="background:${c === "Kenya" ? KE : NP}"` : ""} aria-hidden="true"></i>`;

/* ---- automations (the snapshot) ---- */

function attentionHtml(rows) {
  const flagged = rows.filter((r) => r.flag);
  if (!flagged.length) return emptyState("Nothing needs a look.");
  return `<ul class="at-attention">${flagged.map((r) => `<li><b>${esc(r.name)}</b>
    <span class="hint-inline">${esc([r.base, r.section, r.flag].join(" · "))}</span>${r.note ? `<br><span class="hint-inline">${esc(r.note)}</span>` : ""}</li>`).join("")}</ul>`;
}
const muted = (v) => (v === "Not captured" ? `<span class="hint-inline">${esc(v)}</span>` : esc(v));
function automationsTable(rows) {
  if (!rows.length) return filteredEmpty();
  return `<div class="lms-table-wrap"><table class="lms-table intel-table">
    <thead><tr><th class="lms-name">Automation</th><th>Base</th><th class="lms-name">Section</th><th>Status</th><th>Trigger</th><th class="lms-name">Action</th><th>Reaches</th><th>Flag</th></tr></thead>
    <tbody>${rows.map((r) => `<tr>
      <td class="lms-name wrap"><b>${esc(r.name)}</b>${r.note ? `<br><span class="hint-inline">${esc(r.note)}</span>` : ""}</td>
      <td>${esc(r.base)}</td><td class="lms-name">${esc(r.section)}</td>
      <td><span class="pill ${r.on ? "ok" : "muted"}">${r.on ? "On" : "Off"}</span></td>
      <td>${muted(r.trigger)}</td><td class="lms-name">${muted(r.action)}</td><td>${esc(r.reaches)}</td>
      <td>${r.flag ? `<span class="pill warm">${esc(r.flag)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>`;
}
/** The automations list with its own filters and search, inside `box`. */
function automationsPanel(box, rows, { bases = null } = {}) {
  box.innerHTML = `<div class="panel-head"><h2>Automations</h2>
      <span class="dq-head-actions">
        ${bases ? `<label class="sr-only" for="atBase">Base</label><select id="atBase"><option value="">All bases</option>${bases.map((b) => `<option>${esc(b)}</option>`).join("")}</select>` : ""}
        <label class="sr-only" for="atStatus">Status</label><select id="atStatus"><option value="">On and off</option><option value="on">On only</option><option value="off">Off only</option><option value="flag">Needs a look</option></select>
      </span></div>
    <div class="panel-search"><label class="sr-only" for="atQ">Search automations</label><input id="atQ" type="search" placeholder="Search names, sections, actions…" autocomplete="off"></div>
    <p class="chart-meta" id="atCount"></p><div id="atTable"></div>`;
  const pick = (s) => box.querySelector(s);
  const draw = () => {
    const base = pick("#atBase")?.value || "", status = pick("#atStatus").value, q = pick("#atQ").value.trim().toLowerCase();
    const shown = rows.filter((r) => (!base || r.base === base)
      && (!status || (status === "flag" ? !!r.flag : r.on === (status === "on")))
      && (!q || [r.name, r.section, r.action, r.trigger, r.reaches, r.note].join(" ").toLowerCase().includes(q)));
    pick("#atCount").textContent = `Showing ${n(shown.length)} of ${n(rows.length)}`;
    pick("#atTable").innerHTML = automationsTable(shown);
  };
  box.querySelectorAll("select").forEach((s) => s.addEventListener("change", draw));
  pick("#atQ").addEventListener("input", draw);
  draw();
}
const onOffBy = (rows, key) => {
  const m = new Map();
  for (const r of rows) { const g = m.get(r[key]) || { label: r[key], on: 0, off: 0 }; g[r.on ? "on" : "off"]++; m.set(r[key], g); }
  return [...m.values()].sort((a, b) => b.on + b.off - (a.on + a.off));
};
const onOffRows = (groups) => groups.map((g) => ({ label: g.label, parts: [g.on, g.off], figure: n(g.on + g.off), figureNote: g.off ? `${n(g.off)} off` : "all on" }));

function automationsHtml(autos, bases, live) {
  const t = autos.totals;
  return `<div class="panel at-fade"><div class="panel-head"><h2>Automations</h2></div>
      <p class="chart-meta">${esc(`${n(t.on)} of ${n(t.total)} automations are on; ${n(t.off)} are off and ${n(t.flagged)} need a look.`)}</p>
      <div class="stat-row">
        ${tile("Bases", bases.length, live ? "the token can read" : "in the M&E account")}
        ${tile("Automations", t.total, "across every base")}
        ${tile("Switched off", t.off, "keep, fix or delete", t.off > 0)}
        ${tile("Need a look", t.flagged, "off, unnamed or a copy", t.flagged > 0)}
        ${tile("Reach outside Airtable", t.outside, "email, GitHub or Salesforce")}
      </div>
      <div class="body-grid">
        ${card("Automations by base", stackRows(autos.bases.filter((b) => b.total).map((b) => ({ label: b.name, parts: [b.on, b.off], figure: n(b.total), figureNote: b.off ? `${n(b.off)} off` : "all on" })), ONOFF, { noun: "automations", title: "Automations by base" }))}
        ${card("What they reach", stackRows(autos.reaches.map((r) => ({ label: r.name, parts: [r.on, r.off], figure: n(r.total), figureNote: r.off ? `${n(r.off)} off` : "" })), ONOFF, { noun: "automations", title: "Automations by what they reach" }))}
      </div></div>
    <div class="panel"><div class="panel-head"><h2>Needs a look</h2></div>${attentionHtml(autos.automations || [])}</div>
    <div class="panel" id="atAutos"></div>`;
}

/* ---- headline figures ---- */

/** A figure's value in the country picked (a table without a country field: all of it). */
const valueIn = (split, k, c) => (c && k.hasCountry ? split[c] : split.total);

/** A headline figure as a tile that opens its table. */
function kpiTile(p, k, c, split = k.records, label = k.label) {
  const v = valueIn(split, k, c);
  const sub = !k.hasCountry ? (c ? `No country field: all ${k.noun}` : `in ${k.table.name}`)
    : c ? `${split === k.records ? `${pct(v, split.total)}% of all ${k.noun}` : `${pct(v, split.total)}% of the total`} · ${k.table.name}`
    : `Kenya ${n(split.Kenya)} · Nepal ${n(split.Nepal)}`;
  return `<button type="button" class="stat-tile at-kpi" data-open="${esc(`${p.code}|${k.table.id}`)}" aria-label="${esc(`${label}: ${n(v)}. Open ${k.table.name}`)}">
    <div class="s-label"><span class="s-title">${esc(label)}</span><span class="at-go" aria-hidden="true">→</span></div>
    <div class="s-num">${esc(n(v))}</div><div class="s-sub">${esc(sub)}</div>${!c && k.hasCountry ? miniSplit(split.Kenya, split.Nepal) : ""}</button>`;
}
const kpiTiles = (p, c) => p.kpis.flatMap((k) => [
  kpiTile(p, k, c),
  k.sum ? kpiTile(p, k, c, k.sum, k.sum.label) : "",
  k.distinct ? kpiTile(p, k, c, k.distinct, k.distinct.label) : "",
]).join("");
/** A breakdown (the pipeline by status): with both countries, Kenya beside Nepal at each stage;
    in one country, the stages as columns in their own order. */
function breakdown(k, c) {
  const title = `${k.label} by ${k.by.field}${c && k.hasCountry ? ` · ${c}` : ""}`;
  if (!c && k.hasCountry) {
    return card(title, groupedBars(k.by.values.map((v) => ({ label: v.label, values: [v.Kenya, v.Nepal] })), COUNTRY_SERIES,
      { noun: k.noun, title, colours: [KE, NP] }));
  }
  const vals = k.by.values;
  return card(title, columnChart(vals.map((v, i) => ({ label: v.label, value: valueIn(v, k, c), colour: step(i, vals.length) })), { noun: k.noun, title }));
}

function overviewHtml(data, c) {
  const projects = data.projects;
  if (!projects.length) return `<div class="panel">${emptyState("The token can't read any programme's base yet.")}</div>`;
  const figures = projects.flatMap((p) => p.kpis.filter((k) => k.hasCountry).map((k) => ({ p, k })));
  const compare = !c && figures.length ? `<div class="panel at-fade"><div class="panel-head"><h2>Kenya and Nepal, side by side</h2>
      <span class="chart-meta" style="margin:0">Each programme's records, split by country</span></div>
      ${stackRows(figures.map(({ p, k }) => ({ label: `${p.code} · ${k.label}`, parts: [k.records.Kenya, k.records.Nepal],
        figure: n(k.records.Kenya + k.records.Nepal), figureNote: `${pct(k.records.Kenya, k.records.Kenya + k.records.Nepal)}% Kenya` })), BY_COUNTRY, { noun: "records", title: "Records by country" })}</div>` : "";
  const leaders = c ? `<div class="stat-row at-fade">${projects.filter((p) => p.kpis.length).map((p) => {
    const k = p.kpis[0];
    return kpiTile(p, k, c, k.records, `${p.code} · ${k.label}`).replace("<button ", `<button${hue(p.code)} `);
  }).join("")}</div>` : "";
  const cards = projects.map((p) => {
    const live = p.tables.filter((t) => !t.archived).length;
    const by = p.kpis.find((k) => k.by);
    return `<section class="panel at-proj-card at-fade" aria-label="${esc(p.name)}"${hue(p.code)}>
      <div class="panel-head"><h2><span class="at-code">${esc(p.code)}</span>${esc(p.name)}</h2>
        <button type="button" class="btn btn-outline btn-sm" data-project="${esc(p.code)}">Open <span aria-hidden="true">→</span></button></div>
      <p class="chart-meta">${esc(`${n(live)} tables in ${p.baseName}${c ? ` · ${c}` : ""}`)}</p>
      ${p.kpis.length ? `<div class="stat-row at-kpis">${kpiTiles(p, c)}</div>` : `<p class="hint-inline">No headline figures set for this programme: open it to chart its tables.</p>`}
      ${by ? breakdown(by, c) : ""}</section>`;
  }).join("");
  return `${leaders}${compare}<div class="at-proj-grid">${cards}</div>`;
}

/* ---- a table, field by field ---- */

/* ---- choosing each picture, as an analyst would ----
   Choices: a tick box or two answers → one bar split in two; values on a scale (a status, a
   stage, a rating, numbers) → columns in that order; anything else → bars ranked largest first,
   the top 10 when there are many; Kenya beside Nepal when both are shown. Numbers: a short scale
   of whole numbers → a column per value; otherwise a histogram, with the median beside the
   average when a few large values pull it up. Dates → a figure, columns, or a line, by how many
   months. Fewer than three filled in → the figures, no chart. */
const ORDINAL_NAME = /status|stage|phase|level|grade|rating|priority|progress|score|step|tier|band|condition|maturity|satisfaction|quality|risk/i;
const SCALES = [["low", "medium", "high"], ["poor", "fair", "good", "very good", "excellent"], ["never", "rarely", "sometimes", "often", "always"],
  ["not started", "in progress", "on-going", "ongoing", "completed", "done"], ["strongly disagree", "disagree", "neutral", "agree", "strongly agree"]];
const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const FULL_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** Where a value sits on a calendar scale: a month (January, Jan, 2026-03) or a quarter (Q1, Q3 2026); else null. */
const calendarAt = (label) => {
  const v = label.trim().toLowerCase();
  const q = v.match(/^q([1-4])\b(?:\D*(\d{4}))?/);
  if (q) return (Number(q[2]) || 0) * 10 + Number(q[1]);
  const ym = v.match(/^(\d{4})-(\d{2})/);
  if (ym) return Number(ym[1]) * 100 + Number(ym[2]);
  const [word, year] = v.replace(".", "").split(/\s+/);
  const m = FULL_MONTHS.findIndex((full, i) => word === full || word === MONTH_NAMES[i] || (i === 8 && word === "sept"));
  if (m >= 0 && (!year || /^\d{4}$/.test(year))) return (Number(year) || 0) * 100 + m + 1;
  return null;
};
const ordinal = (f) => {
  const vals = f.choices.values.map((v) => v.label.trim().toLowerCase());
  if (f.multi || f.type === "checkbox" || vals.length < 3) return false;
  return vals.every((v) => /^\d/.test(v)) || vals.every((v) => calendarAt(v) != null)
    || SCALES.some((sc) => vals.every((v) => sc.includes(v))) || (ORDINAL_NAME.test(f.name) && !!f.order?.length);
};
/** A scale's values in its own order: the calendar for months and quarters, else the field's options as set in Airtable, else by the number they start with. */
function inOrder(f, rows) {
  const at = (label) => { const i = f.order?.indexOf(label) ?? -1; return i < 0 ? 1e6 : i; };
  // Months and quarters keep the calendar's order, whatever order the options were made in.
  if (rows.every((r) => calendarAt(r.label) != null)) return [...rows].sort((a, b) => calendarAt(a.label) - calendarAt(b.label));
  return [...rows].sort((a, b) => (f.order?.length ? at(a.label) - at(b.label) : 0) || (parseFloat(a.label) - parseFloat(b.label)) || 0);
}
const chipsFor = (f) => `<p class="at-chips-label">Show only:</p><div class="at-tables">${f.choices.values.slice(0, 12).map((v) =>
  `<button type="button" class="at-chip at-chip-sm" data-at-field="${esc(f.id)}" data-at-value="${esc(v.label)}">${esc(v.label)}</button>`).join("")}</div>`;
/** A total only means something for amounts and counts, not for ratings or percentages. */
const adds = (f) => !["percent", "rating"].includes(f.type) && !/%|percent|rate|score|rating|average|avg/i.test(f.name);

function fieldCard(f, t, c, viewOnly = false) {
  const chips = (x) => (viewOnly ? "" : chipsFor(x));
  const records = t.records;
  const subj = subjectOf(t.table.name);
  const title = titleFor(f, subj);
  if (f.kind === "choice") {
    const k = f.choices.distinct;
    const other = f.choices.other ? `<p class="chart-note">${esc(`And ${n(f.choices.other)} more across ${n(k - f.choices.values.length)} other values.`)}</p>` : "";
    if (f.filled < 3) {
      return card(title, `${why("Listed", f.filled ? `Only ${count(f.filled, subj)} answered: too few to chart.` : "Nobody has answered this yet.")}<p class="at-figs">${f.choices.values.map((v) => `<span><b>${esc(n(v.value))}</b> ${esc(v.label)}</span>`).join("")}</p>`);
    }
    if (f.type === "checkbox") {
      const yes = f.choices.values.find((v) => v.label === "Yes")?.value ?? 0;
      return card(title, `${why("Pie", `${pct(yes, records)}% of ${subj.ones} are ticked: ${n(yes)} of ${n(records)}.`)}${
        donut([{ label: "Ticked", value: yes, colour: CAT[0] }, { label: "Not ticked", value: Math.max(0, records - yes), colour: OTHER }], { noun: "records", title, centre: `${pct(yes, records)}%` })}`);
    }
    const scale = ordinal(f);
    const calendar = scale && f.choices.values.every((v) => calendarAt(v.label) != null);
    // A month name on an axis is written short ("Sep 2026"); the tooltip keeps it whole.
    const shortLabel = (label) => (calendar && /^[a-z]/i.test(label.trim()) && !/^q\d/i.test(label.trim())
      ? label.trim().replace(/^([a-z]{3})[a-z.]*/i, "$1") : label);
    const rows = (scale ? inOrder(f, f.choices.values) : f.choices.values).map((v) => ({ ...v, label: shortLabel(v.label), full: v.label, ...(viewOnly ? {} : { drill: { atField: f.id, atValue: v.label } }) }));
    const split = !c && k <= 8 && f.split?.some((r) => r.Kenya || r.Nepal);
    const say = sayChoice(f, subj, { split, scale, calendar, records });
    if (split) {
      const both = scale ? inOrder(f, f.split) : f.split;
      return card(title, `${why("Grouped bars", say)}${
        groupedBars(both.map((r) => ({ label: r.label, values: [r.Kenya, r.Nepal] })), COUNTRY_SERIES, { noun: "records", title: `${title}, Kenya beside Nepal`, colours: [KE, NP] })}${chips(f)}${other}`);
    }
    // A few answers that make one whole: a pie, each slice its own colour, counts and shares beside it.
    if (!f.multi && !scale && k >= 2 && k <= 5 && !f.choices.other) {
      return card(title, `${why("Pie", say)}${
        donut(f.choices.values.map((v, i) => ({ label: v.label, value: v.value, colour: catOf(f, v.label, i) })), { noun: "records", title })}${chips(f)}`);
    }
    if (scale && k <= 12) {
      return card(title, `${why("Columns in order", say)}${
        columnChart(rows.map((r, i) => ({ ...r, colour: calendar ? CAT[quarterOf(r.full)] : step(i, rows.length) })),
          { noun: "records", title, drill: !viewOnly, key: calendar && rows.length > 4 ? QUARTERS.map((q, i) => ({ label: q, colour: CAT[i] })) : [] })}${other}`);
    }
    return card(title, `${why(k > 12 ? "Top 10, ranked" : "Ranked bars", say)}${
      barList(k <= CAT.length && !f.choices.other ? rows.map((r, i) => ({ ...r, colour: catOf(f, r.full, i) }))
        : [...rows].sort((a, b) => b.value - a.value).map((r, i, all) => ({ ...r, colour: step(all.length - 1 - Math.min(i, all.length - 1), all.length) })),
      { noun: "records", sort: true, top: 10, shareOf: f.filled, ...(viewOnly ? {} : { act: "show only these records" }), empty: "Nothing filled in yet." })}${other}`);
  }
  if (f.kind === "number") {
    const s = f.number;
    const figs = `<p class="at-figs">${adds(f) ? `<span><b>${esc(n(s.sum))}</b> total</span>` : ""}<span><b>${esc(n(s.average))}</b> average</span>${
      s.median != null ? `<span><b>${esc(n(s.median))}</b> median</span>` : ""}<span><b>${esc(`${n(s.min)}–${n(s.max)}`)}</b> range</span></p>`;
    if (isFlag(f)) {
      const yes = s.exact.find((e) => e.label === "1")?.value ?? 0, no = s.exact.find((e) => e.label === "0")?.value ?? 0;
      return card(title, `${why("Pie", `${n(yes)} of ${n(yes + no)} ${subj.ones} (${pct(yes, yes + no)}%) are marked ${quote(cap(spoken(f.name)))}.`)}${
        donut([{ label: "Yes (1)", value: yes, colour: CAT[0] }, { label: "No (0)", value: no, colour: OTHER }], { noun: "records", title, centre: `${pct(yes, yes + no)}%` })}`);
    }
    const say = sayNumber(f, subj, records);
    if (f.filled < 3 || s.min === s.max) return card(title, `${figs}${why("Figures only", f.filled < 3 && s.min !== s.max ? `Only ${count(f.filled, subj)} answered: too few to chart.` : say)}`);
    if (s.exact && s.exact.length >= 2) {
      return card(title, `${figs}${why("Columns per value", say)}${
        columnChart(s.exact.map((e, i, all) => ({ ...e, colour: step(i, all.length) })), { noun: "records", title: `${title}: records with each value` })}`);
    }
    if (s.bins.length > 1 && s.bins.every((b) => b.from != null)) {
      return card(title, `${figs}${why("Histogram", say)}${
        histogram(s.bins.map((b, i, all) => ({ from: b.from, to: b.to, value: b.value, colour: s.median != null && s.median >= b.from && (s.median < b.to || i === all.length - 1) ? CAT[1] : "var(--chart-1)" })),
          { noun: "records", title: `${title}: how the values spread`, fmt: short, key: s.median != null ? [{ label: `The median (${short(s.median)}) falls here`, colour: CAT[1], value: s.bins.find((b, i, all) => s.median >= b.from && (s.median < b.to || i === all.length - 1))?.value ?? 0 }] : [] })}`);
    }
    return card(title, `${figs}${why("Columns", say)}${columnChart(s.bins, { noun: "records", title: `${title}: how the values spread` })}`);
  }
  if (f.kind === "date") {
    return card(title, `${monthsChart(f.months, { noun: "records", title }, sayMonths(f.months, subj))}`);
  }
  return "";
}

function tableHtml(t, c) {
  const fields = t.fields || [];
  const subj = subjectOf(t.table.name);
  const cf = t.country?.field, counts = t.country?.counts || { Kenya: 0, Nepal: 0, neither: 0 };
  const avgFill = fields.length && t.records ? Math.round(fields.reduce((s, f) => s + pct(f.filled, t.records), 0) / fields.length) : 0;
  // The most telling first: choices (what the filters ask about), then amounts, then dates, each
  // the fullest first. A field filled in on fewer than one record in ten is folded away.
  const rank = (f) => ({ choice: 0, number: 1, date: 2 })[f.kind] ?? 3;
  const drawn = [...fields].filter((f) => f.id !== cf?.id && ["choice", "number", "date"].includes(f.kind))
    .sort((a, b) => rank(a) - rank(b) || b.filled - a.filled);
  const rare = (f) => t.records >= 10 && f.filled / t.records < 0.1;
  const charts = drawn.filter((f) => !rare(f)).map((f) => fieldCard(f, t, c)).filter(Boolean);
  const rareCharts = drawn.filter(rare).map((f) => fieldCard(f, t, c)).filter(Boolean);
  const rest = fields.filter((f) => !["choice", "number", "date"].includes(f.kind));
  const restLine = (f) => f.kind === "items" ? `${n(f.items.total)} linked across ${n(f.filled)} records`
    : f.kind === "private" ? `${n(f.filled)} filled (contact details: not shown)` : `${n(f.filled)} filled, ${n(f.distinct)} different`;
  const scope = c && !cf ? `<p class="at-note">This table has no country field, so it shows every record, not only ${esc(c)}.</p>`
    : cf ? `<p class="chart-meta">${esc(`Country from “${cf.name}”${counts.neither ? ` · ${n(counts.neither)} records name neither Kenya nor Nepal` : ""}`)}</p>` : "";
  const drill = t.drill ? `<div class="at-crumb-chips"><button type="button" class="at-chip is-on" data-clear-drill aria-label="${esc(`Showing only ${t.drill.name}: ${t.drill.value}. Show all again`)}">${esc(`${t.drill.name}: ${t.drill.value}`)} <span aria-hidden="true">×</span></button></div>` : "";
  return `<div class="panel-head"><h2>${esc(t.table.name)}</h2><span class="chart-meta" style="margin:0">${esc(`${n(t.records)} of ${n(t.country?.of ?? t.records)} records${c && cf ? ` · ${c}` : ""}`)}</span></div>
    ${drill}${scope}
    <div class="stat-row at-fade">
      ${tile(subj.generic ? "Records" : cap(subj.many), t.records, t.truncated ? `the first ${n(t.cap)} read` : t.drill ? "with the value picked" : c && cf ? `in ${c}` : "in this table")}
      ${cf && !c ? `<div class="stat-tile"><div class="s-label"><span class="s-title">Kenya · Nepal</span></div>
          <div class="s-num">${esc(`${n(counts.Kenya)} · ${n(counts.Nepal)}`)}</div><div class="s-sub">${esc(`${pct(counts.Kenya, counts.Kenya + counts.Nepal)}% in Kenya`)}</div>${miniSplit(counts.Kenya, counts.Nepal)}</div>` : ""}
      ${tile("Fields", fields.length, `${n(charts.length + rareCharts.length)} drawn as charts`)}
      ${tile("Filled in", `${avgFill}%`, "average across fields", avgFill < 50)}
    </div>
    ${t.records ? `<div class="body-grid at-fade">
      ${card(subj.generic ? "Records added by month" : `Number of ${subj.many}, by month recorded`, monthsChart(t.added, { noun: "records", title: subj.generic ? "Records added by month" : `Number of ${subj.many}, by month recorded`, empty: "No records yet." }, sayMonths(t.added, subj)))}
      ${card("How complete each question is", `${why("Bars to a line", sayFill(fields, t.records))}${bulletList(fields.map((f) => ({ label: f.name, value: pct(f.filled, t.records) })), { unit: "%", noun: "filled", line: { value: 100, label: "100% filled" }, top: 10, empty: "No records yet." })}`)}
      ${charts.join("")}
    </div>${rareCharts.length ? `<details class="at-rare"><summary>${esc(`Rarely filled in (${rareCharts.length} fields, under 10% of records)`)}</summary><div class="body-grid">${rareCharts.join("")}</div></details>` : ""}` : emptyState(c ? `No records in ${c} here.` : "No records here.", t.drill ? "Clear the value picked to see more." : "")}
    ${rest.length ? `<h3 class="chart-subhead">Other fields</h3><ul class="at-fields">${rest.map((f) => `<li><b>${esc(f.name)}</b> <span class="hint-inline">${esc(`${typeName(f.type)} · ${restLine(f)}`)}</span></li>`).join("")}</ul>` : ""}
    ${t.preview.rows.length ? `<h3 class="chart-subhead">First ${n(t.preview.rows.length)} records</h3><div class="lms-table-wrap"><table class="lms-table intel-table">
      <thead><tr>${t.preview.columns.map((col) => `<th class="lms-name">${esc(col)}</th>`).join("")}</tr></thead>
      <tbody>${t.preview.rows.map((r) => `<tr>${r.map((cell) => `<td class="lms-name wrap">${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}`;
}

/* ---- a programme's indicator dashboard ----
   As its monitoring dashboard in Airtable lays it out (GET /me/airtable/indicators/:project):
   one section per indicator of the results framework, its code and definition on top, its
   headline figures as tiles, then its charts, each titled for what it shows and explained in
   a sentence worked out from the numbers. */

/** "1 teacher", "4 teachers"; "1 teacher observed". */
const nounFor = (v, noun) => {
  if (v !== 1) return noun;
  const words = noun.split(" "), i = words.findIndex((w) => /s$/.test(w));
  if (i >= 0) words[i] = words[i].replace(/s$/, "");
  return words.join(" ");
};
const many = (v, noun) => (noun ? `${n(v)} ${nounFor(v, noun)}` : n(v));
const listed = (xs) => (xs.length > 4 ? `${xs.length} values` : xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const TIME_FIELD = /month|quarter|term|year|date/i;
/** The parts of one whole, read out: the largest and the next (or those level at the top), the
    smallest when it alone is smallest, and the latest when the parts follow time. */
function sayParts(items, noun, { time = false } = {}) {
  const list = items.filter((i) => i.value > 0);
  if (!list.length) return "Nothing recorded yet.";
  const total = list.reduce((t, i) => t + i.value, 0);
  const ranked = [...list].sort((a, b) => b.value - a.value), top = ranked[0], low = ranked.at(-1);
  const level = ranked.filter((i) => i.value === top.value);
  if (list.length === 1) return total === 1 ? `The one ${nounFor(1, noun || "record")} recorded is ${quote(top.label)}.` : `All ${many(total, noun)} fall under ${quote(top.label)}.`;
  if (level.length === list.length) return `An even split: ${listed(level.map((i) => quote(i.label)))}, ${n(top.value)} each (${pct(top.value, total)}%).`;
  const lowAlone = ranked.length > 2 && ranked.filter((i) => i.value === low.value).length === 1;
  let say = level.length > 1
    ? `${listed(level.map((i) => quote(i.label)))} are level at the top, with ${n(top.value)} each (${pct(top.value, total)}%).`
    : `${quote(top.label)} is the largest: ${many(top.value, noun)} of ${n(total)} (${pct(top.value, total)}%), then ${quote(ranked[1].label)} with ${n(ranked[1].value)} (${pct(ranked[1].value, total)}%).`;
  if (lowAlone && low !== ranked[1]) say += ` The smallest: ${quote(low.label)} (${n(low.value)}).`;
  const last = list.at(-1);
  if (time && list.length > 2 && !level.includes(last) && !(lowAlone && last === low)) say += ` The latest, ${last.label}, has ${n(last.value)}.`;
  return say;
}
/** Two or more amounts side by side: each one's total and share, and where most sit. */
function saySeries(ch, noun) {
  const tot = ch.series.map((s, i) => ({ label: s, value: ch.rows.reduce((t, r) => t + (r.values[i] || 0), 0) }));
  const all = tot.reduce((t, s) => t + s.value, 0);
  if (!all) return "Nothing recorded yet.";
  const rows = ch.rows.map((r) => ({ label: r.label, value: r.values.reduce((t, v) => t + (v || 0), 0) })).sort((a, b) => b.value - a.value);
  return `In all: ${listed(tot.map((s) => `${s.label} ${n(s.value)} (${pct(s.value, all)}%)`))}.${
    rows.length > 1 ? ` ${rows[0].label} has the most${noun ? `, ${many(rows[0].value, noun)}` : ` (${n(rows[0].value)})`}${rows[1].value === rows[0].value ? `, level with ${rows[1].label}` : ""}.` : ""}`;
}
/** Shares that make 100% (levels by term): the share meeting the mark each time, and the change. */
function sayStack(ch) {
  const rows = ch.rows.filter((r) => r.values.some((v) => v != null));
  if (!rows.length) return "Nothing recorded yet.";
  if (ch.good?.some(Boolean)) {
    const at = rows.map((r) => ({ label: r.label, v: Math.round(r.values.reduce((t, v, i) => t + (ch.good[i] ? v || 0 : 0), 0)) }));
    const mark = ch.series.filter((_, i) => ch.good[i]).join(" or ");
    let say = `At grade level (${mark}): ${at.map((a) => `${a.label} ${a.v}%`).join(", ")}.`;
    if (at.length > 1) {
      const d = at.at(-1).v - at[0].v;
      say += d >= 1 ? ` Up ${d} points from ${at[0].label} to ${at.at(-1).label}.` : d <= -1 ? ` Down ${-d} points from ${at[0].label} to ${at.at(-1).label}.` : ` About the same from ${at[0].label} to ${at.at(-1).label}.`;
    }
    const last = rows.at(-1), big = last.values.reduce((b, v, i) => ((v || 0) > (last.values[b] || 0) ? i : b), 0);
    return `${say} In ${last.label}, the largest group is ${ch.series[big]} (${Math.round(last.values[big] || 0)}%).`;
  }
  const last = rows.at(-1), big = last.values.reduce((b, v, i) => ((v || 0) > (last.values[b] || 0) ? i : b), 0);
  return `In ${last.label}, the largest share is ${ch.series[big]} (${Math.round(last.values[big] || 0)}%).`;
}
/** One chart of an indicator, its picture chosen by its kind and how many amounts it holds. */
function indChart(ch, ind) {
  // Records are counted in the indicator's own noun; a sum (learners, parents) in none, as its series name it.
  const noun = ch.measure === "sum" ? "" : ch.unit ? "%" : ind.noun;
  const single = ch.series.length === 1;
  const time = TIME_FIELD.test(ch.by);
  const blankNote = ch.blank && ch.records && ch.blank / ch.records >= 0.1 ? ` ${n(ch.blank)} of ${n(ch.records)} have no ${spoken(ch.by)} recorded.` : "";
  const items = ch.rows.map((r) => ({ label: r.label, value: r.values[0] || 0 }));
  const colours = (k) => ch.series.map((_, i) => (i < CAT.length ? CAT[i] : OTHER)).slice(0, k);
  let type, say, body;
  if (!ch.rows.length) return card(ch.title, `${why("Nothing yet", "Nothing recorded for this yet.")}`);
  if (ch.kind === "stack") {
    type = "100% bars"; say = sayStack(ch);
    const shade = ch.series.map((_, i) => step(ch.series.length - 1 - i, ch.series.length));
    body = `<ul class="chart-key">${ch.series.map((s, i) => `<li><i style="background:${shade[i]}"></i>${esc(s)}</li>`).join("")}</ul>${
      stackRows(ch.rows.map((r) => ({ label: r.label, parts: r.values.map((v) => v || 0),
        figure: ch.good?.some(Boolean) ? `${Math.round(r.values.reduce((t, v, i) => t + (ch.good[i] ? v || 0 : 0), 0))}%` : null,
        figureNote: ch.good?.some(Boolean) ? "at grade level" : "" })), ch.series.map((s, i) => ({ label: s, colour: shade[i] })), { noun: "%", title: ch.title })}`;
  } else if (!single) {
    say = saySeries(ch, noun);
    if (ch.kind === "bars" || ch.series.length > 3) {
      type = "Stacked bars";
      const rows = [...ch.rows].map((r) => ({ label: r.label, parts: r.values.map((v) => v || 0) }))
        .sort((a, b) => b.parts.reduce((t, v) => t + v, 0) - a.parts.reduce((t, v) => t + v, 0)).slice(0, ch.top || 12)
        .map((r) => ({ ...r, figure: n(r.parts.reduce((t, v) => t + v, 0)) }));
      body = `<ul class="chart-key">${ch.series.map((s, i) => `<li><i style="background:${colours(ch.series.length)[i]}"></i>${esc(s)}</li>`).join("")}</ul>${
        stackRows(rows, ch.series.map((s, i) => ({ label: s, colour: colours(ch.series.length)[i] })), { noun, title: ch.title })}`;
    } else {
      type = "Grouped bars";
      body = groupedBars(ch.rows.map((r) => ({ label: r.label, values: r.values })), ch.series.map((s) => ({ label: s })), { noun, title: ch.title, colours: colours(ch.series.length) });
    }
  } else if (ch.kind === "pie" && items.filter((i) => i.value).length <= 5) {
    type = "Pie"; say = sayParts(items, noun);
    const total = items.reduce((t, i) => t + i.value, 0), top = [...items].sort((a, b) => b.value - a.value)[0];
    body = donut(items.map((i, k) => ({ ...i, colour: k < CAT.length ? CAT[k] : OTHER })), { noun, title: ch.title, centre: `${pct(top.value, total)}%` });
  } else if (ch.kind === "columns") {
    type = time ? "Columns in time order" : "Columns in order"; say = sayParts(items, noun, { time });
    body = columnChart(items.map((i, k) => ({ ...i, colour: step(k, items.length) })), { noun, title: ch.title });
  } else {
    type = ch.top && items.length > ch.top ? `Top ${ch.top}, ranked` : "Ranked bars"; say = sayParts(items, noun);
    body = barList([...items].sort((a, b) => b.value - a.value).map((i, k, all) => ({ ...i, colour: step(all.length - 1 - k, all.length) })),
      { noun, sort: true, top: ch.top || 10, shareOf: items.reduce((t, i) => t + i.value, 0) });
  }
  return card(ch.title, `${why(type, say + blankNote)}${body}`);
}
/** An indicator's headline figure as a tile: a count of some records carries its share of all. */
function indTile(g, ind) {
  const value = g.value == null ? "—" : g.unit === "%" ? `${Math.round(g.value * 10) / 10}%` : g.value;
  const sub = g.value == null ? "not found in the table"
    : g.kind === "count" && g.where && g.of ? `${pct(g.value, g.of)}% of ${many(g.of, ind.noun)}`
    : g.kind === "average" && g.of ? `average over ${many(g.of, ind.noun)}`
    : g.kind === "sum" && g.of ? `across ${many(g.of, ind.noun)}` : "";
  return tile(g.label, value, sub);
}
function indicatorsHtml(d, c) {
  const list = d.indicators || [];
  const shown = list.filter((i) => i.records > 0), none = list.filter((i) => !i.records);
  if (!shown.length) return `<div class="panel">${emptyState(c ? `Nothing recorded in ${c} for these indicators yet.` : "Nothing recorded for these indicators yet.")}</div>`;
  const nav = `<nav class="at-ind-nav" aria-label="Indicators">${shown.map((ind, i) =>
    `<button type="button" class="at-chip at-chip-sm" data-ind-jump="${i}"><b>${esc(ind.code)}</b> ${esc(ind.title)}</button>`).join("")}</nav>`;
  const sections = shown.map((ind, i) => `<section class="panel at-ind at-fade" id="atInd${i}" aria-labelledby="atIndH${i}">
      <div class="at-ind-head"><span class="at-code">${esc(ind.code)}</span><h2 id="atIndH${i}">${esc(ind.title)}</h2></div>
      <p class="at-ind-def">${esc(ind.definition)}</p>
      <div class="stat-row">${ind.figures.map((g) => indTile(g, ind)).join("")}</div>
      ${ind.charts.length ? `<div class="body-grid">${ind.charts.map((ch) => indChart(ch, ind)).join("")}</div>` : ""}
    </section>`).join("");
  return `<div class="panel at-ind-top">${nav}${none.length ? `<p class="at-note">${esc(`Nothing recorded${c ? ` in ${c}` : ""} yet for ${listed(none.map((i) => `${i.code} ${i.title}`))}.`)}</p>` : ""}</div>${sections}`;
}

/* ---- the Staff dashboard's Airtable part (GET /staff/dashboard/airtable; staff-ui.js) ----
   View only: the same figures, breakdowns and indicator charts as above, as plain tiles
   (nothing opens a table), for the programme and country picked there. */
function staticTile(k, c, split, label) {
  const v = valueIn(split, k, c);
  const sub = !k.hasCountry ? `${k.table.name} · every country (no country field)`
    : c ? k.table.name : `Kenya ${n(split.Kenya)} · Nepal ${n(split.Nepal)}`;
  return `<div class="stat-tile at-kpi"><div class="s-label"><span class="s-title">${esc(label)}</span></div>
    <div class="s-num">${esc(n(v))}</div><div class="s-sub">${esc(sub)}</div>${!c && k.hasCountry ? miniSplit(split.Kenya, split.Nepal) : ""}</div>`;
}
export function staffAirtableHtml(d) {
  if (!d.configured) {
    return `<div class="panel">${emptyState("Airtable isn't connected yet.", "An administrator adds the AIRTABLE_TOKEN secret once; M&E's Airtable page says how.")}</div>`;
  }
  const c = d.country || "";
  const where = c || "Kenya and Nepal";
  const ps = (d.projects || []).filter((p) => p.kpis?.length);
  const cards = ps.map((p) => {
    const tiles = p.kpis.flatMap((k) => [staticTile(k, c, k.records, k.label),
      k.sum ? staticTile(k, c, k.sum, k.sum.label) : "", k.distinct ? staticTile(k, c, k.distinct, k.distinct.label) : ""]).join("");
    const by = p.kpis.find((k) => k.by);
    return `<section class="panel at-proj-card" aria-label="${esc(p.name)}"${hue(p.code)}>
      <div class="panel-head"><h2><span class="at-code">${esc(p.code)}</span>${esc(p.name)}</h2></div>
      <p class="chart-meta">${esc(`Airtable · ${where}`)}</p>
      <div class="stat-row at-kpis">${tiles}</div>${by ? breakdown(by, c) : ""}</section>`;
  }).join("");
  const inds = (d.indicators || []).length ? `<div class="sd-ind"${hue("QEP")}>${indicatorsHtml(d, c)}</div>` : "";
  return `<div class="at-viz">${cards ? `<div class="at-proj-grid">${cards}</div>`
    : `<div class="panel">${emptyState(`No Airtable figures for this programme in ${where} yet.`)}</div>`}${inds}</div>`;
}

/** One form picked on the Staff dashboard (GET /staff/dashboard/airtable/:base/:table): its totals
    and a chart per question, as M&E's page draws them, with nothing to click and no records. */
export function staffFormHtml(t, country = "", { title = true } = {}) {
  const c = t.country?.picked || "", cf = t.country?.field, counts = t.country?.counts || { Kenya: 0, Nepal: 0 };
  const subj = subjectOf(t.table.name);
  const rank = (f) => ({ choice: 0, number: 1, date: 2 })[f.kind] ?? 3;
  const charts = [...t.fields].filter((f) => f.id !== cf?.id && f.filled).sort((a, b) => rank(a) - rank(b) || b.filled - a.filled).map((f) => fieldCard(f, t, c, true)).filter(Boolean);
  return `<div class="at-viz"><div class="panel"><div class="panel-head">${title ? `<h2>${esc(t.table.name)}</h2>` : ""}<span class="chart-meta" style="margin:0">${esc(cf ? c || "Kenya and Nepal" : "Every country")}</span></div>
    ${!cf && country ? `<p class="at-note">This form has no country field, so it shows every record, not only ${esc(country)}.</p>` : ""}
    <div class="stat-row">${tile("Records", t.records, t.truncated ? `the first ${n(t.cap)} read` : c && cf ? `in ${c}` : "in this form")}${cf && !c ? `<div class="stat-tile"><div class="s-label"><span class="s-title">Kenya · Nepal</span></div>
      <div class="s-num">${esc(`${n(counts.Kenya)} · ${n(counts.Nepal)}`)}</div><div class="s-sub">records</div>${miniSplit(counts.Kenya, counts.Nepal)}</div>` : ""}</div>
    ${!t.records ? emptyState("No records in this form for this country yet.") : `<div class="body-grid">${card("Records added by month", monthsChart(t.added, { noun: "records", title: "Records added by month" }, sayMonths(t.added, subj)))}${charts.join("")}</div>
    <p class="chart-note">Totals only. Names, contacts, written answers and single records are left out.</p>`}</div></div>`;
}

/* ---- the page ---- */

const SETUP = `<div class="panel at-setup"><div class="panel-head"><h2>Connect Airtable to see every table</h2></div>
  <p>The automations below come from a snapshot. To chart every table, record and field live (read-only), an administrator adds an Airtable token once:</p>
  <ol>
    <li>In Airtable, open <b>Builder hub → Personal access tokens → Create token</b>.</li>
    <li>Give it the scopes <b>data.records:read</b> and <b>schema.bases:read</b> only, and access to the M&amp;E bases.</li>
    <li>In Supabase, open the project's <b>Edge Functions → Secrets</b> and add <b>AIRTABLE_TOKEN</b> with the token as its value.</li>
  </ol>
  <p class="hint-inline">The portal only reads from Airtable: it never changes a base.</p></div>`;

export async function renderAirtableAutomations(el) {
  el.classList.add("at-viz");
  el.innerHTML = `<div class="panel at-head"><div class="panel-head"><h2>Airtable</h2><span class="chart-meta" id="atWhen" style="margin:0"></span></div>
    <div id="atFilters">${skeleton(1, { avatar: false })}</div><p class="at-crumb" id="atCrumb" aria-live="polite"></p></div>
    <div id="atSetup"></div><div id="atView"></div>`;
  let home, autos;
  try { [home, autos] = await Promise.all([apiGet("/me/airtable"), apiGet("/me/airtable-automations")]); }
  catch (e) { el.querySelector("#atFilters").innerHTML = errorState(friendlyError(e), () => renderAirtableAutomations(el)); return; }

  const live = !!home.configured;
  const bases = home.bases || [];
  const view = el.querySelector("#atView");
  el.querySelector("#atWhen").textContent = live ? `Live from Airtable · automations as of ${day(autos.snapshotDate)}` : `Automations as of ${day(autos.snapshotDate)} · Airtable not connected`;
  const showAutomations = () => {
    view.innerHTML = automationsHtml(autos, bases, live);
    automationsPanel(view.querySelector("#atAutos"), autos.automations || [], { bases: autos.bases.map((b) => b.name) });
  };
  if (!live) {
    el.querySelector("#atSetup").innerHTML = SETUP;
    el.querySelector("#atFilters").innerHTML = "";
    showAutomations();
    return;
  }

  const picks = loadPicks();
  const state = { country: ["Kenya", "Nepal"].includes(picks.country) ? picks.country : "", project: picks.project || "overview", table: picks.table || "", drill: null,
    pview: picks.pview === "tables" ? "tables" : "indicators" };
  let data = null, seq = 0;
  const filters = el.querySelector("#atFilters"), crumb = el.querySelector("#atCrumb");

  const drawFilters = () => {
    const seg = (items, attr, cur, label) => `<div class="at-seg" role="group" aria-label="${esc(label)}">${items.map((it) =>
      `<button type="button" class="at-seg-btn" data-${attr}="${esc(it.id)}" aria-pressed="${it.id === cur}"${it.title ? ` title="${esc(it.title)}"` : ""}>${it.html}</button>`).join("")}</div>`;
    const countries = [{ id: "", html: `${dot("")}All countries` }, { id: "Kenya", html: `${dot("Kenya")}Kenya` }, { id: "Nepal", html: `${dot("Nepal")}Nepal` }];
    const projects = [{ id: "overview", html: "Overview" },
      ...(data?.projects || []).map((p) => ({ id: p.code, html: esc(p.code === "REG" ? "Registries" : p.code), title: p.name })),
      { id: "automations", html: `Automations <span class="at-count">${esc(n(autos.totals.total))}</span>` }];
    filters.innerHTML = `<div class="at-filters">
      <div class="at-filter-row"><span class="at-filter-label">Country</span>${seg(countries, "country", state.country, "Country")}</div>
      <div class="at-filter-row"><span class="at-filter-label">Project</span>${seg(projects, "project", state.project, "Project")}</div></div>`;
  };
  const drawCrumb = () => {
    const p = data?.projects.find((x) => x.code === state.project);
    const t = p?.tables.find((x) => x.id === state.table);
    const bits = [`${dot(state.country)}<b>${esc(state.country || "Kenya and Nepal")}</b>`,
      state.project === "overview" ? "Overview" : state.project === "automations" ? "Automations" : esc(p?.name || state.project)];
    if (p && t) bits.push(esc(t.name));
    if (p && t && state.drill) bits.push(esc(`${state.drill.name}: ${state.drill.value}`));
    crumb.innerHTML = bits.join(`<span class="at-sep" aria-hidden="true">›</span>`);
  };
  const go = () => { savePicks(state); drawFilters(); drawCrumb(); render(); };

  const loadTable = async (p) => {
    const box = view.querySelector("#atTableView");
    if (!box) return;
    const mine = ++seq;
    box.innerHTML = skeleton(4, { avatar: false });
    const q = new URLSearchParams();
    if (state.country) q.set("country", state.country);
    if (state.drill) { q.set("field", state.drill.field); q.set("value", state.drill.value); }
    try {
      const t = await apiGet(`/me/airtable/${encodeURIComponent(p.baseId)}/${encodeURIComponent(state.table)}${q.toString() ? `?${q}` : ""}`);
      if (mine !== seq) return;
      if (state.drill && t.drill) state.drill.name = t.drill.name;
      box.innerHTML = tableHtml(t, state.country);
      drawCrumb();
    } catch (e) { if (mine === seq) box.innerHTML = errorState(friendlyError(e), () => loadTable(p)); }
  };

  const loadIndicators = async (p) => {
    const box = view.querySelector("#atIndView");
    if (!box) return;
    const mine = ++seq;
    box.innerHTML = `<div class="panel">${skeleton(4, { avatar: false })}<p class="hint-inline">Working out each indicator from Airtable: the first time takes a few seconds.</p></div>`;
    try {
      const d = await apiGet(`/me/airtable/indicators/${encodeURIComponent(p.code)}${state.country ? `?country=${encodeURIComponent(state.country)}` : ""}`);
      if (mine === seq) box.innerHTML = indicatorsHtml(d, state.country);
    } catch (e) { if (mine === seq) box.innerHTML = `<div class="panel">${errorState(friendlyError(e), () => loadIndicators(p))}</div>`; }
  };
  /** A programme with indicators: its dashboard or its tables. */
  const viewSwitch = (p) => (p.indicators ? `<div class="at-seg at-pview" role="group" aria-label="Show">${[["indicators", "Indicator dashboard"], ["tables", "Tables"]].map(([id, label]) =>
    `<button type="button" class="at-seg-btn" data-pview="${id}" aria-pressed="${state.pview === id}">${label}</button>`).join("")}</div>` : "");

  const showProject = (p) => {
    const c = state.country;
    if (p.indicators && state.pview === "indicators") {
      view.innerHTML = `<div class="panel at-fade at-proj-card"${hue(p.code)}><div class="panel-head"><h2><span class="at-code">${esc(p.code)}</span>${esc(p.name)}</h2>
          <span class="chart-meta" style="margin:0">${esc(`${n(p.indicators)} indicators${c ? ` · ${c}` : " · Kenya and Nepal"}`)}</span></div>${viewSwitch(p)}</div>
        <div id="atIndView"${hue(p.code)}></div>`;
      loadIndicators(p);
      return;
    }
    const current = p.tables.filter((t) => !t.archived), old = p.tables.filter((t) => t.archived);
    if (!p.tables.some((t) => t.id === state.table)) { state.table = p.kpis[0]?.table.id || current[0]?.id || p.tables[0]?.id || ""; state.drill = null; savePicks(state); }
    const chip = (t) => `<button type="button" class="at-chip" data-table="${esc(t.id)}" aria-pressed="${t.id === state.table}">${esc(t.name)}</button>`;
    const groups = [...new Set(current.map((t) => t.group))];
    const chips = groups.length > 1 || groups[0]
      ? groups.map((g) => `<p class="at-group">${esc(g || "Other tables")}</p><div class="at-tables">${current.filter((t) => t.group === g).map(chip).join("")}</div>`).join("")
      : `<div class="at-tables">${current.map(chip).join("")}</div>`;
    const by = p.kpis.find((k) => k.by);
    const baseName = bases.find((b) => b.id === p.baseId)?.name;
    const rows = (autos.automations || []).filter((r) => r.base === baseName);
    view.innerHTML = `<div class="panel at-fade at-proj-card"${hue(p.code)}><div class="panel-head"><h2><span class="at-code">${esc(p.code)}</span>${esc(p.name)}</h2>
        <span class="chart-meta" style="margin:0">${esc(`${n(current.length)} tables in ${p.baseName}${c ? ` · ${c}` : " · Kenya and Nepal"}`)}</span></div>
        ${viewSwitch(p)}
        ${p.kpis.length ? `<div class="stat-row at-kpis">${kpiTiles(p, c)}</div>` : ""}
        ${by ? `<div class="body-grid">${breakdown(by, c)}</div>` : ""}
        <h3 class="chart-subhead">Tables</h3>${chips}
        ${old.length ? `<details class="at-archived"><summary>${esc(`Archived tables (${old.length})`)}</summary><div class="at-tables">${old.map(chip).join("")}</div></details>` : ""}
      </div>
      <div class="panel" id="atTableView"${hue(p.code)}></div>
      ${rows.length ? `<details class="panel at-autos-fold"><summary><h2>${esc(`Automations in ${baseName} (${rows.length})`)}</h2></summary><div id="atAutos"></div></details>` : ""}`;
    if (rows.length) automationsPanel(view.querySelector("#atAutos"), rows);
    loadTable(p);
  };

  const render = () => {
    if (state.project === "automations") { seq++; showAutomations(); return; }
    if (!data) return;
    const p = data.projects.find((x) => x.code === state.project);
    if (p) { showProject(p); return; }
    state.project = "overview";
    seq++;
    view.innerHTML = overviewHtml(data, state.country);
  };

  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-country],[data-project],[data-pview],[data-ind-jump],[data-open],[data-table],[data-drill],[data-at-field],[data-clear-drill]");
    if (!b || !el.contains(b)) return;
    e.stopPropagation();
    if (b.dataset.country != null) { state.country = b.dataset.country; state.drill = null; go(); }
    else if (b.dataset.project != null) { if (state.project !== b.dataset.project) state.drill = null; state.project = b.dataset.project; go(); }
    else if (b.dataset.pview) { state.pview = b.dataset.pview; go(); }
    else if (b.dataset.indJump != null) el.querySelector(`#atInd${b.dataset.indJump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (b.dataset.open) { const [code, table] = b.dataset.open.split("|"); state.project = code; state.table = table; state.drill = null; state.pview = "tables"; go(); el.querySelector("#atTableView")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (b.dataset.table) {
      state.table = b.dataset.table; state.drill = null; savePicks(state);
      view.querySelectorAll("[data-table]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.table === state.table)));
      drawCrumb(); loadTable(data.projects.find((x) => x.code === state.project));
    } else if (b.dataset.clearDrill != null) { state.drill = null; drawCrumb(); loadTable(data.projects.find((x) => x.code === state.project)); }
    else {
      let d = null;
      if (b.dataset.atField) d = { atField: b.dataset.atField, atValue: b.dataset.atValue };
      else { try { d = JSON.parse(b.dataset.drill); } catch { return; } }
      if (!d?.atField) return;
      state.drill = { field: d.atField, value: d.atValue, name: "" };
      drawCrumb(); loadTable(data.projects.find((x) => x.code === state.project));
      el.querySelector("#atTableView")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  drawFilters(); drawCrumb();
  if (state.project === "automations") render();
  else view.innerHTML = `<div class="panel">${skeleton(4, { avatar: false })}<p class="hint-inline">Reading every programme from Airtable: the first time takes a few seconds.</p></div>`;
  try { data = await apiGet("/me/airtable/projects"); }
  catch (e) { if (state.project !== "automations") view.innerHTML = `<div class="panel">${errorState(friendlyError(e), () => renderAirtableAutomations(el))}</div>`; return; }
  drawFilters(); drawCrumb();
  if (state.project !== "automations") render();
}
