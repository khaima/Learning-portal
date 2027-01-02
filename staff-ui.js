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

   The buttons show every source or one of them. Each source has a
   tick-list for the programme picked: everything, or any one or several of
   its forms (Airtable, KoboToolbox) or kinds of data (the portal).
     Airtable      every form is listed under the headline figures and read
                   when it's opened (GET /staff/dashboard/airtable/:base/:table)
     KoboToolbox   every survey together, or each one picked (fieldOps.kobo.surveys)
     The portal    the parts of the same read (sections)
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
/* The portal's kinds of data, as its tick-list names them (hub-ui.js sections). */
const PORTAL_DATA = [["results", "Term results and targets"], ["field", "Field visits"], ["learning", "Learners, work and marks"], ["teachers", "Teacher training"],
  ["resources", "Learner resources"], ["schools", "Schools"], ["findings", "What the figures say"]];

/** A source's tick-list: everything, or any of its items. groups: [{ label, options: [[value, text]] }]. */
function tickList(key, { all, noun, groups, picked }) {
  const some = groups.filter((g) => g.options.length);
  const total = some.reduce((t, g) => t + g.options.length, 0);
  if (!total) return "";
  const box = (v, t) => `<label class="sd-tick"><input type="checkbox" value="${esc(v)}"${(v ? picked.has(v) : !picked.size) ? " checked" : ""}><span>${esc(t)}</span></label>`;
  return `<fieldset class="sd-list" data-sd-list="${key}"><legend>Choose ${esc(noun)} <span class="sd-count">${picked.size ? `${picked.size} of ${total} chosen` : `all ${total}`}</span></legend>
    <div class="sd-ticks">${box("", all)}</div>
    <div class="sd-scroll">${some.map((g) => `${g.label && some.length > 1 ? `<p class="sd-group">${esc(g.label)}</p>` : ""}<div class="sd-ticks">${g.options.map(([v, t]) => box(v, t)).join("")}</div>`).join("")}</div></fieldset>`;
}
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
    source: SOURCES.some(([k]) => k === saved.source) ? saved.source : "",
  };
  // What's ticked in each source's list; nothing ticked is everything.
  const chosen = { air: new Set(), kobo: new Set(), portal: new Set() };
  const redraw = { air: () => {}, kobo: () => {}, portal: () => {} };
  el.innerHTML = `<div class="sd-top">
      <div class="sd-picks">${select("sdProgramme", "Programme", PROGRAMMES, picks.programme)}${select("sdCountry", "Country", COUNTRIES, picks.country)}</div>
      <p class="hub-period">View only: totals and charts from the portal, KoboToolbox and Airtable. No names or individual records.</p>
      <div class="sd-jump" role="group" aria-label="Show">${[["", "All sources"], ...SOURCES].map(([k, t]) => `<button type="button" class="btn btn-outline q-small" data-sd-source="${k}" aria-pressed="${k === picks.source}">${esc(t)}</button>`).join("")}</div>
    </div>
    ${SOURCES.map(([k, t, about]) => `<section class="sd-source" id="sdSource-${k}" aria-labelledby="sdHead-${k}">
      <div class="sd-head"><h3 class="sd-h" id="sdHead-${k}">${esc(t)}</h3><p>${esc(about)}</p></div><div class="sd-pickbox" id="sdPick-${k}"></div><div class="sd-${k}"></div></section>`).join("")}`;
  const air = el.querySelector(".sd-air"), kobo = el.querySelector(".sd-kobo"), portal = el.querySelector(".sd-portal");
  /** Draws a source's list, forgetting picks that aren't in it (another programme's). */
  const list = (key, o) => {
    const known = new Set(o.groups.flatMap((g) => g.options.map(([v]) => v)));
    for (const v of chosen[key]) if (!known.has(v)) chosen[key].delete(v);
    el.querySelector(`#sdPick-${key}`).innerHTML = tickList(key, { ...o, picked: chosen[key] });
  };
  const showSource = () => {
    for (const [k] of SOURCES) el.querySelector(`#sdSource-${k}`).hidden = !!picks.source && picks.source !== k;
    el.querySelectorAll("[data-sd-source]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sdSource === picks.source)));
  };

  const draw = () => {
    const mine = ++run;
    for (const [k] of SOURCES) { el.querySelector(`#sdPick-${k}`).innerHTML = ""; redraw[k] = () => {}; }
    const qs = new URLSearchParams(Object.entries({ ...query, programme: picks.programme, country: picks.country }).filter(([, v]) => v)).toString();
    if (metaEl) metaEl.textContent = `${labelOf(PROGRAMMES, picks.programme)} · ${labelOf(COUNTRIES, picks.country)}`;
    air.innerHTML = skeletonDashboard({ cards: 3, charts: 2 });
    kobo.innerHTML = skeletonDashboard({ cards: 4, charts: 2 });
    portal.innerHTML = skeletonDashboard({ cards: 4, charts: 4 });

    Promise.all([apiGet(`/staff/dashboard?${qs}`), import("./hub-ui.js")]).then(([d, ui]) => {
      if (mine !== run) return;
      if (metaEl) metaEl.textContent = `${labelOf(PROGRAMMES, picks.programme)} · ${labelOf(COUNTRIES, picks.country)} · ${d.scope?.label || ""}`;
      const none = (title, text) => `<div class="panel">${emptyState(title, text)}</div>`;
      const kenyaOnly = "Pick Kenya, or Kenya and Nepal, to see them. Airtable has Nepal's figures.";
      const what = picks.programme === "ALL" ? "" : " for this programme";
      const K = d.impact?.fieldOps?.kobo;
      const surveys = K?.surveys || [];
      // A survey is kept by its title, so it stays ticked when the programme or country changes.
      list("kobo", { all: "All forms together", noun: "Kobo forms", groups: [{ options: surveys.map((x) => [x.title, x.title]) }] });
      redraw.kobo = () => {
        const some = surveys.map((x, i) => [x, i]).filter(([x]) => chosen.kobo.has(x.title));
        kobo.innerHTML = !d.impact ? none("KoboToolbox holds Kenya's records only.", kenyaOnly)
          : some.length ? some.map(([x, i]) => `<section class="sd-one"><h4>${esc(x.title)}</h4>${x.totalSubmissions ? ui.koboHtml(d, { canOpen, via, survey: i })
            : none("No submissions for this form yet.", "They show here once it sends some.")}</section>`).join("")
            : !K?.totalSubmissions ? none(`No Kobo submissions${what} yet.`, "They show here once its forms send some.") : ui.koboHtml(d, { canOpen, via });
      };
      const has = d.impact ? PORTAL_DATA.filter(([k]) => d.sections.includes(k)) : [];
      list("portal", { all: "All the portal's data", noun: "portal data", groups: [{ options: has }] });
      redraw.portal = () => {
        portal.innerHTML = !d.impact ? none("The portal holds Kenya's records only.", kenyaOnly)
          : !has.length ? none("The portal keeps no records for this programme.", "Its figures come from Airtable and KoboToolbox.")
            : ui.hubHtml(d, { canOpen, via, sections: chosen.portal.size ? [...chosen.portal] : d.sections, kobo: false });
      };
      redraw.kobo();
      redraw.portal();
    }).catch((err) => {
      if (mine !== run) return;
      kobo.innerHTML = errorState(friendlyError(err, "Couldn't load Kobo's figures."), draw);
      portal.innerHTML = errorState(friendlyError(err, "Couldn't load the portal's figures."), draw);
    });

    Promise.all([apiGet(`/staff/dashboard/airtable?${qs}`), import("./airtable-automations-ui.js")]).then(([d, ui]) => {
      if (mine !== run) return;
      const forms = (d.projects || []).flatMap((p) => (p.forms || []).map((t) => ({ value: `${t.base}/${t.id}`, name: t.name, of: [p.name, t.group].filter(Boolean).join(" · ") })));
      const groups = [...new Set(forms.map((f) => f.of))].map((label) => ({ label, options: forms.filter((f) => f.of === label).map((f) => [f.value, f.name]) }));
      list("air", { all: "All forms", noun: "Airtable forms", groups });
      const got = new Map(); // each form is read once, until the programme or country changes
      const openForm = async (box) => {
        const body = box.querySelector(".sd-form-body"), v = box.dataset.sdForm;
        if (box.dataset.state === "loading" || box.dataset.state === "done") return;
        box.dataset.state = "loading";
        body.innerHTML = skeletonDashboard({ cards: 2, charts: 2 });
        try {
          if (!got.has(v)) got.set(v, await apiGet(`/staff/dashboard/airtable/${v.split("/").map(encodeURIComponent).join("/")}?country=${encodeURIComponent(picks.country)}`));
          body.innerHTML = ui.staffFormHtml(got.get(v), d.country || "", { title: false });
          box.dataset.state = "done";
        } catch (err) {
          box.dataset.state = "";
          body.innerHTML = errorState(friendlyError(err, "Couldn't read this form just now."), () => openForm(box));
        }
      };
      redraw.air = async () => {
        const some = forms.filter((f) => chosen.air.has(f.value));
        const shown = some.length ? some : forms;
        air.innerHTML = `${some.length ? "" : ui.staffAirtableHtml(d)}${shown.length ? `${some.length ? "" : `<h4 class="sd-forms-h">Every form (${shown.length}): open one to see its figures</h4>`}
          <div class="sd-forms">${shown.map((f) => `<details class="sd-formbox" data-sd-form="${esc(f.value)}"${some.length ? " open" : ""}><summary><b>${esc(f.name)}</b><span>${esc(f.of)}</span></summary><div class="sd-form-body"></div></details>`).join("")}</div>` : ""}`;
        const boxes = [...air.querySelectorAll(".sd-formbox")];
        boxes.forEach((b) => b.addEventListener("toggle", () => { if (b.open && !some.length) openForm(b); }));
        // Ticked forms are read one after another: Airtable takes only a few requests a second.
        if (some.length) for (const b of boxes) { if (!b.isConnected || mine !== run) return; await openForm(b); }
      };
      redraw.air();
    }).catch((err) => {
      if (mine !== run) return;
      air.innerHTML = errorState(friendlyError(err, "Couldn't read Airtable just now."), draw);
    });
  };

  el.querySelector("#sdProgramme").addEventListener("change", (e) => { picks.programme = e.target.value; save(picks); draw(); });
  el.querySelector("#sdCountry").addEventListener("change", (e) => { picks.country = e.target.value; save(picks); draw(); });
  el.querySelector(".sd-jump").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sd-source]");
    if (!b) return;
    picks.source = b.dataset.sdSource;
    save(picks);
    showSource();
  });
  // On the lists themselves, which are drawn afresh: the page around them is drawn into again and again.
  el.querySelectorAll(".sd-pickbox").forEach((b) => b.addEventListener("change", (e) => {
    const field = e.target.closest("[data-sd-list]");
    if (!field) return;
    const key = field.dataset.sdList, set = chosen[key], v = e.target.value;
    if (!v) set.clear(); else if (e.target.checked) set.add(v); else set.delete(v);
    const boxes = [...field.querySelectorAll("input")];
    boxes.forEach((b) => { b.checked = b.value ? set.has(b.value) : !set.size; });
    field.querySelector(".sd-count").textContent = set.size ? `${set.size} of ${boxes.length - 1} chosen` : `all ${boxes.length - 1}`;
    redraw[key]();
  }));
  // An indicator's chip scrolls to it (the M&E Airtable page's own handler isn't here).
  air.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ind-jump]");
    if (b) air.querySelector(`#atInd${b.dataset.indJump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  showSource();
  draw();
}
