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
   Then the portal's and Kobo's charts (hub-ui.js, GET /staff/dashboard)
   and Airtable's (airtable-automations-ui.js, GET /staff/dashboard/airtable),
   each loading on its own: Airtable takes a few seconds the first time.
   ============================================================ */
import { apiGet } from "./api.js";
import { esc, emptyState, errorState, friendlyError, skeletonDashboard } from "./util.js";

const PROGRAMMES = [["ALL", "All programmes"], ["QEP", "Quality Education (QEP)"], ["INF", "Infrastructure (INF)"],
  ["MEP", "Micro-Enterprise (MEP)"], ["SDP", "Skills Development (SDP)"]];
const COUNTRIES = [["Kenya", "Kenya"], ["Nepal", "Nepal"], ["both", "Kenya and Nepal"]];
const STORE = "hpf.staffDashboard";
const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { return {}; } };
const save = (p) => { try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* private mode: not remembered */ } };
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
    </div>
    <h3 class="sd-h">From the portal and KoboToolbox</h3><div class="sd-portal"></div>
    <h3 class="sd-h">From Airtable</h3><div class="sd-air"></div>`;
  const portal = el.querySelector(".sd-portal"), air = el.querySelector(".sd-air");

  const draw = () => {
    const mine = ++run;
    const qs = new URLSearchParams(Object.entries({ ...query, programme: picks.programme, country: picks.country }).filter(([, v]) => v)).toString();
    if (metaEl) metaEl.textContent = `${labelOf(PROGRAMMES, picks.programme)} · ${labelOf(COUNTRIES, picks.country)}`;
    portal.innerHTML = skeletonDashboard({ cards: 4, charts: 4 });
    air.innerHTML = skeletonDashboard({ cards: 3, charts: 2 });

    Promise.all([apiGet(`/staff/dashboard?${qs}`), import("./hub-ui.js")]).then(([d, ui]) => {
      if (mine !== run) return;
      if (metaEl) metaEl.textContent = `${labelOf(PROGRAMMES, picks.programme)} · ${labelOf(COUNTRIES, picks.country)} · ${d.scope?.label || ""}`;
      portal.innerHTML = !d.impact
        ? `<div class="panel">${emptyState("The portal and KoboToolbox hold Kenya's records only.", "Pick Kenya, or Kenya and Nepal, to see them; Airtable's figures for Nepal are below.")}</div>`
        : ui.hubHtml(d, { canOpen, via, sections: d.sections });
    }).catch((err) => {
      if (mine !== run) return;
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
  // An indicator's chip scrolls to it (the M&E Airtable page's own handler isn't here).
  air.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ind-jump]");
    if (b) air.querySelector(`#atInd${b.dataset.indJump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  draw();
}
