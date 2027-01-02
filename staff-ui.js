/* ============================================================
   HPF Digital Learning Portal — the Staff dashboard (view only).

   For every HPF staff role (programme.dashboard.view): results from the
   portal itself, KoboToolbox and Airtable, for the whole programme, as
   totals and charts — no names, no records, nothing to change.

   Two picks at the top, remembered on this device:
     Programme  All, QEP, Infrastructure, MEP or SDP. Only that
                programme's charts show (programmes.ts says which portal
                and Kobo activities belong to which programme).
     Country    Kenya (first), Nepal, or both. The portal and Kobo hold
                Kenya's records; Airtable holds both countries'.
   Then each source in a part of its own, never mixed in one chart:
     Airtable      airtable-automations-ui.js, GET /staff/dashboard/airtable
     KoboToolbox   hub-ui.js koboHtml, GET /staff/dashboard
     The portal    hub-ui.js hubHtml without Kobo, the same read
   Airtable loads on its own: it takes a few seconds the first time.
   ============================================================ */
import { apiGet } from "./api.js";
import { esc, emptyState, errorState, friendlyError, skeletonDashboard } from "./util.js";

const PROGRAMMES = [["ALL", "All programmes"], ["QEP", "Quality Education (QEP)"], ["INF", "Infrastructure (INF)"],
  ["MEP", "Micro-Enterprise (MEP)"], ["SDP", "Skills Development (SDP)"]];
const COUNTRIES = [["Kenya", "Kenya"], ["Nepal", "Nepal"], ["both", "Kenya and Nepal"]];
const STORE = "hpf.staffDashboard";
const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { return {}; } };
const save = (p) => { try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* private mode: not remembered */ } };
/* The three sources, in the order they're shown. */
const SOURCES = [["air", "Airtable", "Programme records kept in Airtable"], ["kobo", "KoboToolbox", "Survey forms sent from the field"],
  ["portal", "Learning portal", "What schools, teachers, learners and field officers do on the portal"]];
const labelOf = (list, v) => list.find(([k]) => k === v)?.[1] || v;

const select = (id, label, list, value) => `<label class="sd-pick" for="${id}"><span>${esc(label)}</span>
  <select id="${id}" class="inline-select">${list.map(([v, t]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;

let run = 0;
/** Draws the dashboard into el. opts: { query: { county, school }, canOpen, via, metaEl } */
export function renderStaffDashboard(el, { query = {}, canOpen = () => false, via = "staff-dashboard", metaEl = null } = {}) {
  const saved = load();
  const picks = {
    programme: PROGRAMMES.some(([k]) => k === saved.programme) ? saved.programme : "ALL",
    country: COUNTRIES.some(([k]) => k === saved.country) ? saved.country : "Kenya",
  };
  el.innerHTML = `<div class="sd-top">
      <div class="sd-picks">${select("sdProgramme", "Programme", PROGRAMMES, picks.programme)}${select("sdCountry", "Country", COUNTRIES, picks.country)}</div>
      <p class="hub-period">View only: totals and charts from the portal, KoboToolbox and Airtable. No names or individual records.</p>
      <div class="sd-jump" role="group" aria-label="Go to a source">${SOURCES.map(([k, t]) => `<button type="button" class="btn btn-outline q-small" data-sd-jump="${k}">${esc(t)}</button>`).join("")}</div>
    </div>
    ${SOURCES.map(([k, t, about]) => `<section class="sd-source" id="sdSource-${k}" aria-labelledby="sdHead-${k}">
      <div class="sd-head"><h3 class="sd-h" id="sdHead-${k}" tabindex="-1">${esc(t)}</h3><p>${esc(about)}</p></div><div class="sd-${k}"></div></section>`).join("")}`;
  const air = el.querySelector(".sd-air"), kobo = el.querySelector(".sd-kobo"), portal = el.querySelector(".sd-portal");

  const draw = () => {
    const mine = ++run;
    const qs = new URLSearchParams(Object.entries({ ...query, programme: picks.programme, country: picks.country }).filter(([, v]) => v)).toString();
    if (metaEl) metaEl.textContent = `${labelOf(PROGRAMMES, picks.programme)} · ${labelOf(COUNTRIES, picks.country)}`;
    air.innerHTML = skeletonDashboard({ cards: 3, charts: 2 });
    kobo.innerHTML = skeletonDashboard({ cards: 4, charts: 2 });
    portal.innerHTML = skeletonDashboard({ cards: 4, charts: 4 });

    Promise.all([apiGet(`/staff/dashboard?${qs}`), import("./hub-ui.js")]).then(([d, ui]) => {
      if (mine !== run) return;
      if (metaEl) metaEl.textContent = `${labelOf(PROGRAMMES, picks.programme)} · ${labelOf(COUNTRIES, picks.country)} · ${d.scope?.label || ""}`;
      const none = (title, text) => `<div class="panel">${emptyState(title, text)}</div>`;
      const kenyaOnly = "Pick Kenya, or Kenya and Nepal, to see them; Airtable's figures for Nepal are above.";
      const what = picks.programme === "ALL" ? "" : " for this programme";
      kobo.innerHTML = !d.impact ? none("KoboToolbox holds Kenya's records only.", kenyaOnly)
        : !d.impact.fieldOps?.kobo?.totalSubmissions ? none(`No Kobo submissions${what} yet.`, "They show here once its surveys send some.")
          : ui.koboHtml(d, { canOpen, via });
      portal.innerHTML = !d.impact ? none("The portal holds Kenya's records only.", kenyaOnly)
        : !d.sections.some((s) => s !== "kobo") ? none("The portal keeps no records for this programme.", "Its figures come from Airtable and KoboToolbox, above.")
          : ui.hubHtml(d, { canOpen, via, sections: d.sections, kobo: false });
    }).catch((err) => {
      if (mine !== run) return;
      kobo.innerHTML = errorState(friendlyError(err, "Couldn't load Kobo's figures."), draw);
      portal.innerHTML = errorState(friendlyError(err, "Couldn't load the portal's figures."), draw);
    });

    Promise.all([apiGet(`/staff/dashboard/airtable?${qs}`), import("./airtable-automations-ui.js")]).then(([d, ui]) => {
      if (mine !== run) return;
      air.innerHTML = ui.staffAirtableHtml(d);
    }).catch((err) => {
      if (mine !== run) return;
      air.innerHTML = errorState(friendlyError(err, "Couldn't read Airtable just now."), draw);
    });
  };

  el.querySelector("#sdProgramme").addEventListener("change", (e) => { picks.programme = e.target.value; save(picks); draw(); });
  el.querySelector("#sdCountry").addEventListener("change", (e) => { picks.country = e.target.value; save(picks); draw(); });
  el.querySelector(".sd-jump").addEventListener("click", (e) => {
    const k = e.target.closest("[data-sd-jump]")?.dataset.sdJump;
    if (!k) return;
    el.querySelector(`#sdSource-${k}`).scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector(`#sdHead-${k}`).focus({ preventScroll: true });
  });
  // An indicator's chip scrolls to it (the M&E Airtable page's own handler isn't here).
  air.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ind-jump]");
    if (b) air.querySelector(`#atInd${b.dataset.indJump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  draw();
}
