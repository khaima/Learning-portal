/* ============================================================
   HPF Digital Learning Portal — the M&E Airtable account's automations
   (GET /me/airtable-automations; airtable_automations.ts).

   Every automation in the four M&E bases (Base 0, QEP, Infrastructure,
   SDP): how many are on, what they reach outside Airtable, which need a
   look (off, unnamed, a leftover copy), and the full list to search.
   Airtable's API doesn't list automations, so it's a snapshot read by
   hand — the page says from when. Loaded the first time the page opens
   (console.js).
   ============================================================ */
import { apiGet } from "./api.js";
import { stackRows } from "./charts.js";
import { esc, skeleton, errorState, emptyState, filteredEmpty, friendlyError } from "./util.js";

const ONOFF = [{ label: "On", colour: "var(--cat-1)" }, { label: "Off", colour: "var(--paper-sunk)" }];
const n = (v) => Number(v || 0).toLocaleString();
const day = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function tile(label, value, sub, warn = false) {
  return `<div class="stat-tile${warn ? " intel-warn" : ""}"><div class="s-label"><span class="s-title">${esc(label)}</span></div>
    <div class="s-num">${esc(n(value))}</div><div class="s-sub">${esc(sub)}</div></div>`;
}

function summaryHtml(d) {
  const t = d.totals;
  const busiest = [...d.bases].sort((a, b) => b.total - a.total)[0];
  const none = d.bases.filter((b) => !b.total).map((b) => b.name);
  return `<p class="chart-meta">${esc(`${n(t.on)} of ${n(t.total)} automations are on. ${n(t.off)} are off and ${n(t.flagged)} need a look. ${busiest ? `${busiest.name} has the most (${n(busiest.total)}).` : ""}`)}</p>
    <div class="stat-row">
      ${tile("Automations", t.total, `across ${n(t.bases)} bases`)}
      ${tile("Switched on", t.on, "running now")}
      ${tile("Switched off", t.off, "keep, fix or delete", t.off > 0)}
      ${tile("Need a look", t.flagged, "off, unnamed or a copy", t.flagged > 0)}
      ${tile("Reach outside Airtable", t.outside, "email, GitHub or Salesforce")}
    </div>
    <div class="body-grid">
      <div class="chart-card"><h3 class="chart-subhead">By base</h3>
        ${stackRows(d.bases.map((b) => ({ label: b.name, parts: [b.on, b.off], figure: n(b.total), figureNote: b.off ? `${n(b.off)} off` : "all on" })), ONOFF,
          { noun: "automations", title: "Automations on and off, by base" })}
        ${none.length ? `<p class="chart-note">${esc(`${none.join(", ")}: no automations.`)}</p>` : ""}</div>
      <div class="chart-card"><h3 class="chart-subhead">What they reach</h3>
        ${stackRows(d.reaches.map((r) => ({ label: r.name, parts: [r.on, r.off], figure: n(r.total), figureNote: r.off ? `${n(r.off)} off` : "" })), ONOFF,
          { noun: "automations", title: "Automations on and off, by what they reach" })}</div>
    </div>`;
}

function attentionHtml(rows) {
  const flagged = rows.filter((r) => r.flag);
  if (!flagged.length) return emptyState("Nothing needs a look.");
  return `<ul class="at-attention">${flagged.map((r) => `<li><b>${esc(r.name)}</b>
    <span class="hint-inline">${esc([r.base, r.section, r.flag].join(" · "))}</span>${r.note ? `<br><span class="hint-inline">${esc(r.note)}</span>` : ""}</li>`).join("")}</ul>`;
}

const muted = (v) => (v === "Not captured" ? `<span class="hint-inline">${esc(v)}</span>` : esc(v));
function tableHtml(rows) {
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

export async function renderAirtableAutomations(el) {
  el.innerHTML = `<div class="panel"><div class="panel-head"><h2>Airtable automations</h2><span class="chart-meta" id="atWhen" style="margin:0"></span></div>
    <div id="atSummary">${skeleton(3, { avatar: false })}</div></div>`;
  let d;
  try { d = await apiGet("/me/airtable-automations"); }
  catch (e) { el.querySelector("#atSummary").innerHTML = errorState(friendlyError(e), () => renderAirtableAutomations(el)); return; }

  const rows = d.automations || [];
  el.querySelector("#atWhen").textContent = `Snapshot of ${day(d.snapshotDate)}`;
  el.querySelector("#atSummary").innerHTML = summaryHtml(d);
  el.insertAdjacentHTML("beforeend", `
    <div class="panel"><div class="panel-head"><h2>Needs a look</h2></div>${attentionHtml(rows)}</div>
    <div class="panel"><div class="panel-head"><h2>All automations</h2>
      <span class="dq-head-actions">
        <label class="sr-only" for="atBase">Base</label><select id="atBase"><option value="">All bases</option>${d.bases.map((b) => `<option>${esc(b.name)}</option>`).join("")}</select>
        <label class="sr-only" for="atStatus">Status</label><select id="atStatus"><option value="">On and off</option><option value="on">On only</option><option value="off">Off only</option><option value="flag">Needs a look</option></select>
      </span></div>
      <div class="panel-search"><label class="sr-only" for="atQ">Search automations</label><input id="atQ" type="search" placeholder="Search names, sections, actions…" autocomplete="off"></div>
      <p class="chart-meta" id="atCount"></p>
      <div id="atTable"></div></div>
    <details class="more-detail"><summary>Where this comes from</summary>
      <p class="field-hint">${esc(d.source)} Nothing in Airtable was changed to make it. "Not captured" is a trigger or action the list view didn't show: open the automation in Airtable to see it. Scope revision names are shortened.</p></details>`);

  const pick = (sel) => el.querySelector(sel);
  const draw = () => {
    const base = pick("#atBase").value, status = pick("#atStatus").value, q = pick("#atQ").value.trim().toLowerCase();
    const shown = rows.filter((r) => (!base || r.base === base)
      && (!status || (status === "flag" ? !!r.flag : r.on === (status === "on")))
      && (!q || [r.name, r.section, r.action, r.trigger, r.reaches, r.note].join(" ").toLowerCase().includes(q)));
    pick("#atCount").textContent = `Showing ${n(shown.length)} of ${n(rows.length)}`;
    pick("#atTable").innerHTML = tableHtml(shown);
  };
  for (const s of ["#atBase", "#atStatus"]) pick(s).addEventListener("change", draw);
  pick("#atQ").addEventListener("input", draw);
  draw();
}
