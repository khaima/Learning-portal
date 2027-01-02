/* ============================================================
   HPF Digital Learning Portal — the Staff dashboard
   (every HPF staff role: navigation.js "staff-dashboard").

   Every picture comes from Airtable, laid out as M&E's Airtable
   dashboard (airtable-automations-ui.js, whose charts these are): a
   country, then a project.
     Overview    each programme's headline figures, Kenya beside Nepal
     A project   its figures, then every survey and form in its base with
                 its graphs, one under another; the chips keep any one or
                 several. Old forms are tucked away until picked. QEP also
                 has its indicator dashboard.

   View only, and totals only (airtable.ts staffTable): no names,
   contacts, written answers or records; those stay on M&E's page.
   GET /staff/dashboard/airtable and …/airtable/:base/:table.

   A form is read when it comes near the screen, one at a time: Airtable
   takes only a few requests a second. The picks are remembered on this
   device. Loaded when the page opens (console.js, field.js).
   ============================================================ */
import { apiGet } from "./api.js";
import { emptyState, errorState, esc, friendlyError, skeletonDashboard } from "./util.js";

const STORE = "hpf.staffDashboard";
const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { return {}; } };
const save = (s) => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* private mode: not remembered */ } };
const COUNTRIES = [["", "All countries"], ["Kenya", "Kenya"], ["Nepal", "Nepal"]];

let run = 0;
/** Draws the dashboard into el; metaEl says what's shown. */
export function renderStaffDashboard(el, { metaEl = null } = {}) {
  const saved = load();
  const state = { country: COUNTRIES.some(([k]) => k === saved.country) ? saved.country : "", project: String(saved.project || "overview"), view: saved.view === "indicators" ? "indicators" : "surveys" };
  const only = new Map(); // project → the forms picked (none: every one in use)
  const got = new Map();  // each form's figures, read once per country
  let data = null, ui = null, watch = null;

  el.innerHTML = `<div class="at-viz sd"><div id="sdFilters"></div><p class="sd-note">Live from Airtable. View only: totals and charts, with no names or individual records.</p><div id="sdView">${skeletonDashboard({ cards: 4, charts: 4 })}</div></div>`;
  const filters = el.querySelector("#sdFilters"), view = el.querySelector("#sdView");
  const project = () => data?.projects.find((p) => p.code === state.project) || null;
  const picked = (p) => only.get(p.code) || only.set(p.code, new Set()).get(p.code);

  const seg = (items, attr, cur, label) => `<div class="at-seg" role="group" aria-label="${esc(label)}">${items.map(([id, text, title]) =>
    `<button type="button" class="at-seg-btn" data-sd-${attr}="${esc(id)}" aria-pressed="${id === cur}"${title ? ` title="${esc(title)}"` : ""}>${esc(text)}</button>`).join("")}</div>`;
  const drawFilters = () => {
    filters.innerHTML = `<div class="at-filters"><div class="at-filter-row"><span class="at-filter-label">Country</span>${seg(COUNTRIES, "country", state.country, "Country")}</div>
      <div class="at-filter-row"><span class="at-filter-label">Project</span>${seg([["overview", "Overview"], ...(data?.projects || []).map((p) => [p.code, p.code === "REG" ? "Registries" : p.code, p.name])], "project", state.project, "Project")}</div></div>`;
    if (metaEl) metaEl.textContent = [state.country || "Kenya and Nepal", project()?.name || "Overview"].join(" · ");
  };

  /** The forms, each in a box filled with its graphs as it comes near the screen. */
  const drawForms = (p) => {
    const mine = ++run, box = view.querySelector("#sdForms"), set = picked(p);
    watch?.disconnect();
    const shown = p.tables.filter((t) => (set.size ? set.has(t.id) : !t.archived));
    view.querySelectorAll("[data-sd-form]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sdForm ? set.has(b.dataset.sdForm) : !set.size)));
    view.querySelector("#sdCount").textContent = set.size ? `${shown.length} chosen` : `all ${shown.length}`;
    box.innerHTML = shown.length ? shown.map((t) => `<section class="sd-survey" data-table="${esc(t.id)}" aria-label="${esc(t.name)}"><div class="panel"><div class="panel-head"><h2>${esc(t.name)}</h2></div>${skeletonDashboard({ cards: 1, charts: 2 })}</div></section>`).join("")
      : `<div class="panel">${emptyState("This project has no forms in use in Airtable.", "Its old forms, if any, can be picked above.")}</div>`;
    let queue = Promise.resolve();
    const show = async (s) => {
      if (mine !== run || !s.isConnected) return;
      const key = `${p.baseId}/${s.dataset.table}/${state.country}`;
      try {
        if (!got.has(key)) got.set(key, await apiGet(`/staff/dashboard/airtable/${encodeURIComponent(p.baseId)}/${encodeURIComponent(s.dataset.table)}?country=${state.country || "both"}`));
        if (mine === run) s.innerHTML = ui.staffFormHtml(got.get(key), state.country);
      } catch (err) {
        if (mine !== run) return;
        const name = p.tables.find((t) => t.id === s.dataset.table)?.name || "";
        s.innerHTML = `<div class="panel"><div class="panel-head"><h2>${esc(name)}</h2></div><div></div></div>`;
        s.querySelector(".panel > div:last-child").innerHTML = errorState(friendlyError(err, "Couldn't read this form just now."), () => show(s));
      }
    };
    watch = new IntersectionObserver((seen) => {
      for (const e of seen) if (e.isIntersecting) { watch.unobserve(e.target); queue = queue.then(() => show(e.target)); }
    }, { rootMargin: "900px 0px" });
    box.querySelectorAll(".sd-survey").forEach((s) => watch.observe(s));
  };

  const drawIndicators = async (p) => {
    const mine = ++run, box = view.querySelector("#sdForms");
    watch?.disconnect();
    box.innerHTML = skeletonDashboard({ cards: 3, charts: 3 });
    try {
      const d = await apiGet(`/staff/dashboard/airtable?programme=${encodeURIComponent(p.code)}&country=${state.country || "both"}`);
      if (mine === run) box.innerHTML = ui.indicatorsHtml(d, state.country);
    } catch (err) { if (mine === run) box.innerHTML = errorState(friendlyError(err, "Couldn't work out the indicators just now."), () => drawIndicators(p)); }
  };

  const draw = () => {
    save(state);
    drawFilters();
    const p = project();
    if (!p) {
      run++;
      watch?.disconnect();
      view.innerHTML = `${(data.unread || []).length ? `<p class="sd-note" role="status">Airtable wouldn't open ${esc(data.unread.join(", "))}, so its forms aren't shown.</p>` : ""}${ui.overviewHtml(data, state.country)}`;
      return;
    }
    const chip = (t) => `<button type="button" class="at-chip" data-sd-form="${esc(t.id)}" aria-pressed="false">${esc(t.name)}</button>`;
    const live = p.tables.filter((t) => !t.archived), old = p.tables.filter((t) => t.archived);
    const groups = [...new Set(live.map((t) => t.group))];
    const indicators = p.indicators && state.view === "indicators";
    view.innerHTML = `${ui.projectHead(p, state.country, p.indicators ? seg([["surveys", "Surveys and forms"], ["indicators", "Indicator dashboard"]], "view", state.view, "Show") : "", indicators ? "" : `
        <h3 class="chart-subhead">Surveys and forms <span class="hint-inline" id="sdCount" aria-live="polite"></span></h3>
        <div class="at-tables"><button type="button" class="at-chip" data-sd-form="" aria-pressed="true">All surveys</button>${groups.length > 1 ? "" : live.map(chip).join("")}</div>
        ${groups.length > 1 ? groups.map((g) => `<p class="at-group">${esc(g || "Other forms")}</p><div class="at-tables">${live.filter((t) => t.group === g).map(chip).join("")}</div>`).join("") : ""}
        ${old.length ? `<details class="at-archived"><summary>${esc(`Old forms (${old.length})`)}</summary><div class="at-tables">${old.map(chip).join("")}</div></details>` : ""}`)}
      <div id="sdForms"${ui.hue(p.code)}></div>`;
    if (indicators) drawIndicators(p); else drawForms(p);
  };

  // On the page just drawn, not on el, which is drawn into again and again.
  el.firstElementChild.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sd-country],[data-sd-project],[data-sd-view],[data-sd-form],[data-project],[data-open],[data-ind-jump]");
    if (!b || !data) return;
    e.stopPropagation();
    const { sdCountry, sdProject, sdView, sdForm, project: open, open: figure, indJump } = b.dataset;
    if (indJump != null) { view.querySelector(`#atInd${indJump}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (sdForm != null) {
      const p = project(), set = picked(p);
      if (!sdForm) set.clear(); else if (!set.delete(sdForm)) set.add(sdForm);
      drawForms(p);
      return;
    }
    const again = sdCountry != null ? `[data-sd-country="${sdCountry}"]` : sdView ? `[data-sd-view="${sdView}"]` : "";
    if (sdCountry != null) state.country = sdCountry;
    else if (sdView) state.view = sdView;
    else if (figure) { // a headline figure opens its form
      const at = figure.indexOf("|");
      state.project = figure.slice(0, at);
      state.view = "surveys";
      only.set(state.project, new Set([figure.slice(at + 1)]));
    } else state.project = sdProject ?? open;
    draw();
    (again ? el.querySelector(again) : [...filters.querySelectorAll("[data-sd-project]")].find((x) => x.dataset.sdProject === state.project))?.focus({ preventScroll: true });
    if (figure) view.querySelector("#sdForms")?.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (open) el.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const start = async () => {
    const mine = ++run;
    try {
      const [d, m] = await Promise.all([apiGet("/staff/dashboard/airtable?country=both"), import("./airtable-automations-ui.js")]);
      if (mine !== run) return;
      if (!d.configured) { view.innerHTML = `<div class="panel">${emptyState("Airtable isn't connected yet.", "An administrator adds the AIRTABLE_TOKEN secret once; M&E's Airtable page says how.")}</div>`; return; }
      data = d; ui = m;
      if (!project()) state.project = "overview";
      draw();
    } catch (err) {
      if (mine === run) view.innerHTML = errorState(friendlyError(err, "Couldn't read Airtable just now."), () => { view.innerHTML = skeletonDashboard({ cards: 4, charts: 4 }); start(); });
    }
  };
  drawFilters();
  start();
}
