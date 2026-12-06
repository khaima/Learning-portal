/* ============================================================
   HPF Digital Learning Portal — the M&E Airtable dashboard
   (GET /me/airtable…, airtable.ts; GET /me/airtable-automations,
   airtable_automations.ts).

   Pick a base (Base 0, QEP, Infrastructure, SDP, any other the token
   sees) and the page draws itself: how the base is built, its
   automations, and — table by table — a chart for every field: counts
   for choices, a spread for numbers, months for dates, how full each
   field is, and the first rows. "All bases" is the automations across
   the account. Airtable is only read. Without the AIRTABLE_TOKEN secret
   the page says how to add it, and shows the automations alone.
   Loaded the first time the page opens (console.js).
   ============================================================ */
import { apiGet } from "./api.js";
import { barList, columnChart, stackRows } from "./charts.js";
import { esc, skeleton, errorState, emptyState, filteredEmpty, friendlyError } from "./util.js";

const ONOFF = [{ label: "On", colour: "var(--cat-1)" }, { label: "Off", colour: "var(--paper-sunk)" }];
const n = (v) => Number(v || 0).toLocaleString();
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (ym) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString([], { month: "short", year: "numeric", timeZone: "UTC" });
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const TYPE = {
  singleLineText: "Short text", multilineText: "Long text", richText: "Rich text", singleSelect: "Single choice", multipleSelects: "Multiple choice",
  number: "Number", currency: "Currency", percent: "Percent", rating: "Rating", duration: "Duration", count: "Count", autoNumber: "Auto number",
  date: "Date", dateTime: "Date and time", createdTime: "Created time", lastModifiedTime: "Last modified", checkbox: "Checkbox",
  multipleRecordLinks: "Link to records", multipleLookupValues: "Lookup", rollup: "Rollup", formula: "Formula", multipleAttachments: "Attachments",
  email: "Email", phoneNumber: "Phone", url: "URL", singleCollaborator: "Person", multipleCollaborators: "People", createdBy: "Created by",
  lastModifiedBy: "Last modified by", barcode: "Barcode", button: "Button", externalSyncSource: "Sync source", aiText: "AI text",
};
const typeName = (t) => TYPE[t] || t;

function tile(label, value, sub, warn = false) {
  return `<div class="stat-tile${warn ? " intel-warn" : ""}"><div class="s-label"><span class="s-title">${esc(label)}</span></div>
    <div class="s-num">${esc(typeof value === "number" ? n(value) : value)}</div><div class="s-sub">${esc(sub)}</div></div>`;
}
const card = (title, body, wide = false) => `<div class="chart-card${wide ? " at-wide" : ""}"><h3 class="chart-subhead">${esc(title)}</h3>${body}</div>`;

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

/* ---- a table, field by field ---- */

function fieldCard(f, records) {
  const full = `${n(f.filled)} of ${n(records)} filled (${pct(f.filled, records)}%)`;
  if (f.kind === "choice") {
    const other = f.choices.other ? `<p class="chart-note">${esc(`And ${n(f.choices.other)} more across ${n(f.choices.distinct - f.choices.values.length)} other values.`)}</p>` : "";
    return card(f.name, `<p class="chart-meta">${esc(`${typeName(f.type)} · ${full}`)}</p>${barList(f.choices.values, { noun: "records", sort: true, top: 10, empty: "Nothing filled in yet." })}${other}`);
  }
  if (f.kind === "number") {
    const s = f.number;
    return card(f.name, `<p class="chart-meta">${esc(`${typeName(f.type)} · ${full}`)}</p>
      <p class="at-figs"><span><b>${esc(n(s.sum))}</b> total</span><span><b>${esc(n(s.average))}</b> average</span><span><b>${esc(`${n(s.min)}–${n(s.max)}`)}</b> range</span></p>
      ${columnChart(s.bins, { noun: "records", title: `${f.name}: how the values spread` })}`);
  }
  if (f.kind === "date") {
    return card(f.name, `<p class="chart-meta">${esc(`${typeName(f.type)} · ${full}`)}</p>${columnChart(f.months.map((m) => ({ label: month(m.label), value: m.value })), { noun: "records", time: true, title: `${f.name} by month` })}`);
  }
  return "";
}

function tableHtml(t) {
  const fields = t.fields || [];
  const avgFill = fields.length ? Math.round(fields.reduce((s, f) => s + pct(f.filled, t.records), 0) / fields.length) : 0;
  const charts = fields.map((f) => fieldCard(f, t.records)).filter(Boolean);
  const rest = fields.filter((f) => !["choice", "number", "date"].includes(f.kind));
  const restLine = (f) => f.kind === "items" ? `${n(f.items.total)} linked across ${n(f.filled)} records`
    : f.kind === "private" ? `${n(f.filled)} filled (contact details: not shown)` : `${n(f.filled)} filled, ${n(f.distinct)} different`;
  return `<div class="stat-row">
      ${tile("Records", t.records, t.truncated ? `the first ${n(t.cap)} read` : "in this table")}
      ${tile("Fields", fields.length, `${n(charts.length)} drawn as charts`)}
      ${tile("Filled in", `${avgFill}%`, "average across fields", avgFill < 50)}
    </div>
    <div class="body-grid">
      ${card("Records added by month", columnChart(t.added.map((m) => ({ label: month(m.label), value: m.value })), { noun: "records", time: true, title: "Records added by month", empty: "No records yet." }))}
      ${card("How full each field is", barList(fields.map((f) => ({ label: f.name, value: pct(f.filled, t.records) })), { unit: "%", sort: true, top: 10, empty: "No records yet." }))}
      ${charts.join("")}
    </div>
    ${rest.length ? `<h3 class="chart-subhead">Other fields</h3><ul class="at-fields">${rest.map((f) => `<li><b>${esc(f.name)}</b> <span class="hint-inline">${esc(`${typeName(f.type)} · ${restLine(f)}`)}</span></li>`).join("")}</ul>` : ""}
    ${t.preview.rows.length ? `<h3 class="chart-subhead">First ${n(t.preview.rows.length)} records</h3><div class="lms-table-wrap"><table class="lms-table intel-table">
      <thead><tr>${t.preview.columns.map((c) => `<th class="lms-name">${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${t.preview.rows.map((r) => `<tr>${r.map((c) => `<td class="lms-name wrap">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}`;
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
  el.innerHTML = `<div class="panel"><div class="panel-head"><h2>Airtable</h2><span class="chart-meta" id="atWhen" style="margin:0"></span></div>
    <div class="at-picker" id="atPicker" role="group" aria-label="Choose a base">${skeleton(1, { avatar: false })}</div></div>
    <div id="atSetup"></div><div id="atView"></div>`;
  let home, autos;
  try { [home, autos] = await Promise.all([apiGet("/me/airtable"), apiGet("/me/airtable-automations")]); }
  catch (e) { el.querySelector("#atPicker").innerHTML = errorState(friendlyError(e), () => renderAirtableAutomations(el)); return; }

  const live = !!home.configured;
  el.querySelector("#atWhen").textContent = live ? `Live from Airtable · automations as of ${day(autos.snapshotDate)}` : `Automations as of ${day(autos.snapshotDate)} · Airtable not connected`;
  if (!live) el.querySelector("#atSetup").innerHTML = SETUP;
  const bases = home.bases || [];
  const picker = el.querySelector("#atPicker");
  picker.innerHTML = [{ id: "", name: "All bases" }, ...bases].map((b) =>
    `<button type="button" class="btn btn-outline" data-base="${esc(b.id)}" aria-pressed="false">${esc(b.name)}${b.automations ? ` <span class="hint-inline">${esc(n(b.automations.total))}</span>` : ""}</button>`).join("");
  const view = el.querySelector("#atView");
  let seq = 0;

  const showAll = () => {
    const t = autos.totals, rows = autos.automations || [];
    view.innerHTML = `<div class="panel"><div class="panel-head"><h2>All bases</h2></div>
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
        </div>
        <p class="hint-inline">Pick a base above to see its tables and a chart for every field.</p></div>
      <div class="panel"><div class="panel-head"><h2>Needs a look</h2></div>${attentionHtml(rows)}</div>
      <div class="panel" id="atAutos"></div>`;
    automationsPanel(view.querySelector("#atAutos"), rows, { bases: autos.bases.map((b) => b.name) });
  };

  const showTable = async (baseId, tableId) => {
    const box = view.querySelector("#atTableView");
    if (!box) return;
    const mine = ++seq;
    box.innerHTML = skeleton(4, { avatar: false });
    try {
      const t = await apiGet(`/me/airtable/${encodeURIComponent(baseId)}/${encodeURIComponent(tableId)}`);
      if (mine === seq) box.innerHTML = tableHtml(t);
    } catch (e) { if (mine === seq) box.innerHTML = errorState(friendlyError(e), () => showTable(baseId, tableId)); }
  };

  const showBase = async (b) => {
    const mine = ++seq;
    view.innerHTML = `<div class="panel">${skeleton(4, { avatar: false })}</div>`;
    let d;
    try { d = await apiGet(`/me/airtable/${encodeURIComponent(b.id)}`); }
    catch (e) { if (mine === seq) view.innerHTML = `<div class="panel">${errorState(friendlyError(e), () => showBase(b))}</div>`; return; }
    if (mine !== seq) return;
    const rows = d.automations || [], off = rows.filter((r) => !r.on).length;
    const tables = d.tables || [], fieldCount = tables.reduce((s, t) => s + t.fields, 0);
    view.innerHTML = `<div class="panel"><div class="panel-head"><h2>${esc(d.base?.name || b.name)}</h2>${b.unreadable ? `<span class="pill warm">The token can't read this base</span>` : ""}</div>
        <div class="stat-row">
          ${live ? tile("Tables", tables.length, "in this base") : ""}
          ${live ? tile("Fields", fieldCount, "across its tables") : ""}
          ${tile("Automations", rows.length, rows.length ? `${n(rows.length - off)} on` : "none in this base")}
          ${tile("Switched off", off, "keep, fix or delete", off > 0)}
        </div>
        <div class="body-grid">
          ${live && tables.length ? card("Tables by number of fields", barList(tables.map((t) => ({ label: t.name, value: t.fields })), { noun: "fields", sort: true, top: 10 })) : ""}
          ${live && d.fieldTypes?.length ? card("Kinds of field", barList(d.fieldTypes.map((x) => ({ label: typeName(x.label), value: x.value })), { noun: "fields", sort: true, top: 10 })) : ""}
          ${rows.length ? card("Automations by section", stackRows(onOffRows(onOffBy(rows, "section")), ONOFF, { noun: "automations", title: "Automations by section" })) : ""}
          ${rows.length ? card("What they reach", stackRows(onOffRows(onOffBy(rows, "reaches")), ONOFF, { noun: "automations", title: "Automations by what they reach" })) : ""}
        </div></div>
      ${live && tables.length ? `<div class="panel"><div class="panel-head"><h2>Table</h2>
          <span class="dq-head-actions"><label class="sr-only" for="atTablePick">Table</label><select id="atTablePick">${tables.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select></span></div>
        <div id="atTableView"></div></div>` : ""}
      ${rows.some((r) => r.flag) ? `<div class="panel"><div class="panel-head"><h2>Needs a look</h2></div>${attentionHtml(rows)}</div>` : ""}
      ${rows.length ? `<div class="panel" id="atAutos"></div>` : `<div class="panel">${emptyState("This base has no automations.")}</div>`}`;
    if (rows.length) automationsPanel(view.querySelector("#atAutos"), rows);
    const tp = view.querySelector("#atTablePick");
    if (tp) { tp.addEventListener("change", () => showTable(b.id, tp.value)); showTable(b.id, tp.value); }
  };

  const choose = (id) => {
    picker.querySelectorAll("[data-base]").forEach((x) => {
      const on = x.dataset.base === id;
      x.setAttribute("aria-pressed", String(on));
      x.classList.toggle("btn-primary", on);
      x.classList.toggle("btn-outline", !on);
    });
    const b = bases.find((x) => x.id === id);
    if (b) showBase(b); else { seq++; showAll(); }
  };
  picker.addEventListener("click", (e) => { const btn = e.target.closest("[data-base]"); if (btn) choose(btn.dataset.base); });
  choose("");
}
