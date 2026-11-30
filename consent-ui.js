/* ============================================================
   HPF Digital Learning Portal — consent forms.

   The paper form on screen: Form 2, Media Consent Form – Adults (2027),
   laid out as HPF printed it — the logo and title at the top of each page,
   the numbered sections, the shaded boxes, the address at the foot — and
   page 2 word for word, as its table.

   Field officers fill page 1 in with the adult on a phone or tablet
   (renderConsentCapture): their details, the uses they agree to — tapping
   one crosses it out, as on paper — the box they tick, and a signature
   drawn on screen or a photo of their thumbprint. Each adult is one signed
   record (POST /consents; consent.ts checks it).

   The Education Team and M&E read every record in their area
   (renderConsentArchive): each as the filled-in page 1, with its
   signature, to read or print. The Education Team records a withdrawal
   when someone changes their mind. Nothing is deleted.
   ============================================================ */
import { esc, errorState, friendlyError, toast, confirmDialog, emptyState } from "./util.js";
import { apiGet, apiSend } from "./api.js";

/** Form 2 (2027): the paper form's own words, kept as HPF wrote them. */
export const MEDIA_ADULTS = {
  id: "media-adults-2027",
  title: "Media Consent Form – Adults",
  forWhom: "For teachers, parents, community members, partners and other adults aged 18 or over.",
  instructions: "Fill in this page, tick the box and sign. Give this page back to HPF and keep page 2.",
  intro: "Human Practice Foundation (HPF) would like to use photos, videos, interviews and short stories of you to show the work of HPF’s programmes. You decide. Saying no will not affect your work or involvement with HPF.",
  uses: [
    { key: "donor_updates", label: "Donor updates", detail: "emails to the donors who support your school or programme" },
    { key: "web_social", label: "HPF website and social media", detail: "humanpractice.org, Facebook, Instagram and LinkedIn" },
    { key: "fundraising", label: "HPF fundraising", detail: "in Kenya, Denmark and other countries" },
    { key: "news_media", label: "Newspapers, radio and TV", detail: "in Kenya or abroad" },
  ],
  agree: "Yes, I agree to HPF using my photos, videos and stories in the ways listed above, except any I have crossed out, for 5 years. This includes sending them to HPF in Denmark and storing them online outside Kenya (see page 2). I am 18 or over, and this form was explained to me.",
  years: 5,
  infoTitle: "Information for you – please keep this page",
  infoIntro: "What HPF does with photos and stories, and your rights under Kenya’s Data Protection Act, 2019.",
  info: [
    ["Who we are", "Human Practice Foundation (HPF) Kenya, part of Human Practice Foundation, a Danish charity that builds schools and runs education programmes in Kenya. HPF Kenya is responsible for your data."],
    ["What we collect", "Your name, role, school or place and phone number; photos, videos and voice recordings; short stories and quotes. We do not collect ID numbers or home addresses."],
    ["Why", "To show donors and the public the work of HPF’s programmes, and to raise money for more schools. Only for the uses you agreed to."],
    ["Who sees it", "HPF staff in Kenya and HPF’s communications team in Denmark, who check and publish it. Donors, unless you crossed out donor updates. Anyone, for the website, social media, fundraising and the media."],
    ["Where it is stored", "On secure online services that may keep data outside Kenya: Dropbox (storage) and Mailchimp, in the United States (donor emails). Signed forms are kept in a locked cabinet at the HPF office in Nanyuki."],
    ["The risks, and how we protect you", "Content published online can be seen anywhere in the world, and others may copy or share it. Countries outside Kenya may have different data protection laws. HPF never publishes your phone number or address, never shares health, family or home details without discussing it with you first, never uses AI to create or change your image, limits access to named staff, and HPF Kenya and HPF Denmark have agreed in writing to protect it."],
    ["How long", "Your consent lasts 5 years. After that, HPF uses nothing new without your signature again. Forms are kept while the content is in use, plus 2 years, then destroyed."],
    ["You don’t have to agree", "Signing is your free choice. You can agree to all the uses, cross out any you don’t want, or not sign at all. None of this affects your work or involvement with HPF."],
    ["Changing your mind", "Tell any HPF staff member, phone or write to the office, at any time. You don’t need to give a reason. HPF stops new uses and removes what it controls within 14 days. Emails already sent, and copies others have made online, may not be removable."],
    ["Your rights", "You can ask HPF at any time to tell you what we hold, give you a copy, correct it, stop using it or delete it. HPF gives you a copy within 7 days and does everything else within 14 days. If you are not happy with HPF’s answer, you can complain to the Office of the Data Protection Commissioner (ODPC), www.odpc.go.ke."],
  ],
  contact: "Programme Director, Patriciah Muigai  ·  +254 768 262 680  ·  infomailkenya@humanpractice.org  ·  HPF office, Nanyuki",
  footer: "Human Practice Foundation  ·  P.O. Box 2011-10400, Nanyuki, Kenya  ·  +254 768 262 680  ·  infomailkenya@humanpractice.org",
  formNo: "Form 2  ·  2027",
};
const USE_LABEL = Object.fromEntries(MEDIA_ADULTS.uses.map((u) => [u.key, u.label]));
const LOGO = "./assets/hpf-logo.png";

/** Today in Kenya (EAT, UTC+3), as the API counts it. */
const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
/** The same day some years on (consent.ts addYears). */
function addYears(day, years) {
  const [y, m, d] = day.split("-").map(Number);
  const out = new Date(Date.UTC(y + years, m - 1, d));
  if (out.getUTCMonth() !== m - 1) out.setUTCDate(0);
  return out.toISOString().slice(0, 10);
}
const STATUS_TEXT = { active: "In force", expiring: "Expires within 6 months", expired: "Expired", withdrawn: "Withdrawn" };
function statusOf(r, day = today()) {
  if (r.withdrawnAt) return "withdrawn";
  if (r.expiresOn < day) return "expired";
  return r.expiresOn <= new Date(Date.parse(`${day}T00:00:00Z`) + 183 * 864e5).toISOString().slice(0, 10) ? "expiring" : "active";
}
const usesText = (uses) => (uses || []).map((u) => USE_LABEL[u] || u).join(", ");

/* ------------------------------------------------------------ the paper form's pages */

/** One page of the form: the logo and title at the top, HPF's address at the foot. */
function sheet(inner, label) {
  const f = MEDIA_ADULTS;
  return `<section class="cf-sheet" aria-label="${esc(label)}">
    <header class="cf-head"><img class="cf-logo" src="${LOGO}" alt="Human Practice Foundation"><span>${esc(f.title)}</span></header>
    ${inner}
    <footer class="cf-foot"><span>${esc(f.footer)}</span><span>${esc(f.formNo)}</span></footer>
  </section>`;
}
/** A label and its line, as on paper: the line holds a field, or what was written on it. */
const line = (label, content, grow = 0) =>
  `<div class="cf-line"${grow ? ` style="flex:${grow} 1 0"` : ""}>${label}${content}</div>`;
const said = (v) => `<span class="cf-val">${esc(v || "")}</span>`;
const heading = (n, text) => `<h3 class="cf-h"><span>${n}</span>${esc(text)}</h3>`;

/** Page 2, word for word: what HPF does with photos and stories, and the adult's rights. */
function page2Html() {
  const f = MEDIA_ADULTS;
  return sheet(`<h2 class="cf-title cf-title-2" id="cf-page2">${esc(f.infoTitle)}</h2>
    <p class="cf-sub">${esc(f.infoIntro)}</p>
    <table class="cf-info"><tbody>${f.info.map(([h, t]) => `<tr><th scope="row">${esc(h)}</th><td>${esc(t)}</td></tr>`).join("")}</tbody></table>
    <p class="cf-contact"><b>Contact:</b>  ${esc(f.contact)}</p>`, "Page 2");
}

/** Page 1 as signed: what an adult agreed to, the way they filled it in. */
function filledHtml(r) {
  const f = MEDIA_ADULTS;
  const agreed = new Set(r.uses || []);
  const lbl = (t) => `<span>${esc(t)}</span>`;
  const sig = r.signatureUrl
    ? `<img class="cf-sigimg" src="${esc(r.signatureUrl)}" alt="${esc(r.fullName)}'s ${r.signatureKind === "thumbprint" ? "thumbprint" : "signature"}" loading="lazy">`
    : `<p class="cf-hint">The signature couldn't be loaded just now.</p>`;
  return sheet(`<h2 class="cf-title">${esc(f.title)}</h2>
    <p class="cf-sub">${esc(f.forWhom)} ${esc(f.instructions)}</p>
    <p class="cf-intro">${esc(f.intro)}</p>
    ${heading(1, "Your details")}
    ${line(lbl("Full name:"), said(r.fullName))}
    <div class="cf-row">${line(lbl("Role (e.g. teacher, parent):"), said(r.role), 5638)}${line(lbl("Phone (optional):"), said(r.phone), 4000)}</div>
    ${line(lbl("School, group or place:"), said(`${r.place}${r.county ? ` · ${r.county} County` : ""}`))}
    ${heading(2, "Where HPF may use them")}
    <div class="cf-box">${f.uses.map((u) => `<div class="cf-use${agreed.has(u.key) ? "" : " cf-crossed"}"><b>${esc(u.label)}</b>  –  ${esc(u.detail)}${agreed.has(u.key) ? "" : `<span class="sr-only"> (crossed out)</span>`}</div>`).join("")}</div>
    ${heading(3, "Tick the box and sign")}
    <div class="cf-agree"><span class="cf-tick is-ticked" role="img" aria-label="Ticked"></span><span>${esc(f.agree)}</span></div>
    <div class="cf-row cf-signrow">
      <div class="cf-sig" style="flex:6138 1 0"><div class="cf-sig-head"><span>${r.signatureKind === "thumbprint" ? "Signature or thumbprint: (thumbprint)" : "Signature or thumbprint:"}</span></div>${sig}</div>
      ${line(lbl("Date:"), said(fmtDay(r.signedOn)), 3500)}</div>
    <div class="cf-box cf-staff"><b class="cf-staff-title">For HPF staff</b>
      <div class="cf-row">${line(lbl("Explained by:"), said(r.explainedBy), 3900)}${line(lbl("Language used:"), said(r.language), 2900)}${line(lbl("Date:"), said(fmtDay(r.signedOn)), 2400)}</div>
      <div class="cf-row">${line(lbl("Consent expires on:"), said(fmtDay(r.expiresOn)), 3800)}${line(lbl("Entered in the consent database on:"), said(fmtDay(String(r.enteredAt || "").slice(0, 10))), 5400)}</div>
    </div>`, "Page 1");
}

/** A photo made small enough to send: at most 1000 pixels across, as a JPEG. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1000 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That photo couldn't be read")); };
    img.src = url;
  });
}

/* ------------------------------------------------------------ field officer: fill one in */

export async function renderConsentCapture(el, { user }) {
  let schools = [];
  try { schools = (await apiGet("/schools")).schools || []; } catch { /* the place can still be written in */ }
  const f = MEDIA_ADULTS;
  const lbl = (id, t) => `<label for="${id}">${esc(t)}</label>`;
  const page1 = sheet(`<h2 class="cf-title">${esc(f.title)}</h2>
    <p class="cf-sub">${esc(f.forWhom)} Fill in this page together, tick the box and sign. Read page 2 with them first.</p>
    <p class="cf-intro">${esc(f.intro)}</p>
    ${heading(1, "Your details")}
    ${line(lbl("cf_name", "Full name:"), `<input id="cf_name" autocomplete="off" maxlength="200" required>`)}
    <div class="cf-row">${line(lbl("cf_role", "Role (e.g. teacher, parent):"), `<input id="cf_role" maxlength="100" required>`, 5638)}${line(lbl("cf_phone", "Phone (optional):"), `<input id="cf_phone" type="tel" inputmode="tel" maxlength="30">`, 4000)}</div>
    ${line(lbl("cf_school", "School, group or place:"), `<select id="cf_school"><option value="">Another group or place (write it below)</option>
      ${schools.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.code)})</option>`).join("")}</select>`)}
    <div data-place>${line(lbl("cf_place", "Group or place:"), `<input id="cf_place" maxlength="200" placeholder="e.g. a parents' group, a church, a village">`)}</div>
    ${heading(2, "Where HPF may use them")}
    <div class="cf-box">${f.uses.map((u) => `<label class="cf-use"><input class="sr-only" type="checkbox" name="cf_use" value="${esc(u.key)}" checked><span><b>${esc(u.label)}</b>  –  ${esc(u.detail)}</span></label>`).join("")}</div>
    <p class="cf-note">Don’t want one of these? Tap it to cross it out before you sign, like this:  <s>Newspapers, radio and TV</s></p>
    ${heading(3, "Tick the box and sign")}
    <label class="cf-agree"><input class="sr-only" type="checkbox" id="cf_agree"><span class="cf-tick" aria-hidden="true"></span><span>${esc(f.agree)}</span></label>
    <div class="cf-row cf-signrow">
      <div class="cf-sig" style="flex:6138 1 0">
        <div class="cf-sig-head"><span>Signature or thumbprint:</span>
          <span class="consent-actions"><button type="button" class="btn btn-ghost q-small" data-clear>Clear</button>
          <label class="btn btn-outline q-small" for="cf_thumb">Thumbprint photo</label></span></div>
        <canvas class="cf-pad" width="600" height="200" role="img" aria-label="Signature box: sign with a finger or stylus"></canvas>
        <input id="cf_thumb" type="file" accept="image/*" capture="environment" hidden>
        <img class="cf-thumb" alt="Thumbprint photo" hidden>
        <p class="cf-hint" data-sign-hint>Sign with a finger or stylus above the line.</p>
      </div>
      ${line(lbl("cf_date", "Date:"), `<input id="cf_date" type="date" required>`, 3500)}
    </div>
    <div class="cf-box cf-staff"><b class="cf-staff-title">For HPF staff</b>
      <div class="cf-row">${line(lbl("cf_by", "Explained by:"), `<input id="cf_by" value="${esc(user?.fullName || "")}" readonly>`, 3900)}
        ${line(lbl("cf_lang", "Language used:"), `<input id="cf_lang" list="cf_langs" maxlength="60" required>`, 2900)}
        ${line("<span>Date:</span>", `<span class="cf-val" data-staff-date></span>`, 2400)}</div>
      <div class="cf-row">${line("<span>Consent expires on:</span>", `<span class="cf-val" data-expires></span>`, 3800)}
        ${line("<span>Entered in the consent database on:</span>", `<span class="cf-val">when it's saved</span>`, 5400)}</div>
    </div>
    <datalist id="cf_langs"><option>English</option><option>Kiswahili</option><option>Maa</option><option>Kikuyu</option><option>Kimeru</option></datalist>`, "Page 1");
  el.innerHTML = `
    <p class="field-hint" style="margin-top:0">Fill the form in with the person on this device, one person at a time. Each signed form is saved as its own record, and needs a connection to send.</p>
    <form class="cf-form" novalidate>
      ${page1}
      <button type="submit" class="btn btn-primary btn-block cf-save">Save signed consent</button>
    </form>
    ${page2Html()}
    <div class="consent-mine"><h3>Consents you've recorded</h3><div data-mine><div data-skeleton="list"></div></div></div>`;

  const form = el.querySelector("form");
  const $ = (s) => el.querySelector(s);
  const pad = $(".cf-pad"), ctx = pad.getContext("2d");
  const thumbImg = $(".cf-thumb"), hint = $("[data-sign-hint]");
  let drawn = false, thumb = null, last = null;
  const clearPad = () => {
    ctx.fillStyle = "#fff"; // white, so the saved signature reads on any background
    ctx.fillRect(0, 0, pad.width, pad.height);
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#212721";
    drawn = false;
  };
  const resetSignature = () => {
    thumb = null; clearPad();
    pad.hidden = false; thumbImg.hidden = true; $("#cf_thumb").value = "";
    hint.textContent = "Sign with a finger or stylus above the line.";
  };
  clearPad();
  const at = (e) => {
    const r = pad.getBoundingClientRect();
    return [(e.clientX - r.left) * (pad.width / r.width), (e.clientY - r.top) * (pad.height / r.height)];
  };
  pad.addEventListener("pointerdown", (e) => { pad.setPointerCapture(e.pointerId); last = at(e); e.preventDefault(); });
  pad.addEventListener("pointermove", (e) => {
    if (!last) return;
    const p = at(e);
    ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    last = p; drawn = true;
  });
  for (const t of ["pointerup", "pointercancel"]) pad.addEventListener(t, () => { last = null; });
  $("[data-clear]").addEventListener("click", resetSignature);
  $("#cf_thumb").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { thumb = await shrink(file); } catch (err) { toast("Couldn't use that photo", `${err.message}. Take it again.`, "error"); return; }
    thumbImg.src = thumb; thumbImg.hidden = false; pad.hidden = true;
    hint.textContent = "Thumbprint photo attached. Clear it to sign above the line instead.";
  });

  const school = $("#cf_school"), placeField = $("[data-place]");
  school.addEventListener("change", () => { placeField.hidden = !!school.value; });
  const date = $("#cf_date");
  const showDates = () => {
    $("[data-staff-date]").textContent = fmtDay(date.value);
    $("[data-expires]").textContent = date.value ? fmtDay(addYears(date.value, f.years)) : "";
  };
  date.value = today(); date.max = today();
  date.addEventListener("change", showDates);
  showDates();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = {
      template: f.id, fullName: $("#cf_name").value, role: $("#cf_role").value, phone: $("#cf_phone").value,
      schoolId: school.value || null, place: school.value ? "" : $("#cf_place").value,
      uses: [...form.querySelectorAll('[name="cf_use"]:checked')].map((i) => i.value),
      agreed: $("#cf_agree").checked, signedOn: date.value, language: $("#cf_lang").value,
      signatureKind: thumb ? "thumbprint" : "drawn", signature: thumb || (drawn ? pad.toDataURL("image/png") : ""),
    };
    if (!body.agreed) { toast("The box isn't ticked", "They tick it to agree. If they don't agree, don't save a form.", "error"); return; }
    if (!body.signature) { toast("Not signed yet", "Ask them to sign above the line, or attach a photo of their thumbprint.", "error"); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      await apiSend("POST", "/consents", body);
      toast("Consent saved", `${body.fullName.trim()}'s signed form is in the consent archive.`);
      form.reset(); resetSignature();
      placeField.hidden = false; date.value = today(); showDates();
      el.scrollIntoView({ block: "start" });
      loadMine();
    } catch (err) {
      toast("Not saved", friendlyError(err), "error");
    } finally {
      btn.disabled = false;
    }
  });

  async function loadMine() {
    const box = $("[data-mine]");
    try {
      const { consents } = await apiGet("/consents");
      box.innerHTML = consents.length
        ? `<ul class="consent-mine-list">${consents.map((r) => `<li><b>${esc(r.fullName)}</b> · ${esc(r.role)} · ${esc(r.place)}
            <span class="field-hint">Signed ${esc(fmtDay(r.signedOn))} · ${esc(usesText(r.uses))} · <span class="pill">${esc(STATUS_TEXT[statusOf(r)])}</span></span></li>`).join("")}</ul>`
        : emptyState("None yet", "Each form you save appears here.");
    } catch (err) {
      box.innerHTML = errorState(friendlyError(err), loadMine);
    }
  }
  loadMine();
}

/* ------------------------------------------------------------ Education Team and M&E: the archive */

function recordHtml(r, { canWithdraw }) {
  const st = statusOf(r);
  const withdrawn = r.withdrawnAt
    ? `<div class="alert alert-warn"><div><b>Withdrawn ${esc(fmtDay(String(r.withdrawnAt).slice(0, 10)))}</b>${esc([r.withdrawnBy ? `recorded by ${r.withdrawnBy}` : "", r.withdrawnNote || ""].filter(Boolean).join(": "))}</div></div>` : "";
  return `<details class="consent-rec" data-id="${esc(r.id)}">
    <summary><b>${esc(r.fullName)}</b><span>${esc(r.role)} · ${esc(r.place)}</span><span>Signed ${esc(fmtDay(r.signedOn))}</span><span class="pill">${esc(STATUS_TEXT[st])}</span></summary>
    ${withdrawn}
    ${filledHtml(r)}
    <div class="consent-actions"><button type="button" class="btn btn-outline q-small" data-print>Print</button>
      ${canWithdraw && !r.withdrawnAt ? `<button type="button" class="btn btn-ghost q-small" data-withdraw>Record a withdrawal</button>` : ""}</div>
  </details>`;
}

export async function renderConsentArchive(el, { canWithdraw = false } = {}) {
  el.innerHTML = `
    <p class="field-hint" style="margin-top:0">Every ${esc(MEDIA_ADULTS.title)} recorded by field officers, as they filled it in, with its signature. Field officers fill them in under Surveys &amp; forms → Consent forms.</p>
    <div class="consent-filters">
      <div class="field"><label for="cn_q">Search</label><input id="cn_q" type="search" placeholder="Name, role, school or place…"></div>
      <div class="field"><label for="cn_show">Show</label><select id="cn_show">
        <option value="current">In force</option><option value="expiring">Expiring within 6 months</option>
        <option value="expired">Expired</option><option value="withdrawn">Withdrawn</option><option value="">All</option></select></div>
    </div>
    <p class="chart-meta" data-meta></p>
    <div data-list><div data-skeleton="list"></div></div>
    <details class="consent-rec cf-blank"><summary><b>Page 2</b><span>Information for you, as every adult reads it</span></summary>${page2Html()}</details>`;
  const $ = (s) => el.querySelector(s);
  let all = [];
  const paint = () => {
    const q = $("#cn_q").value.trim().toLowerCase(), show = $("#cn_show").value;
    const counts = { active: 0, expiring: 0, expired: 0, withdrawn: 0 };
    for (const r of all) counts[statusOf(r)]++;
    $("[data-meta]").textContent = `${all.length} signed form${all.length === 1 ? "" : "s"} · ${counts.active + counts.expiring} in force (${counts.expiring} expiring within 6 months) · ${counts.expired} expired · ${counts.withdrawn} withdrawn`;
    const rows = all.filter((r) => {
      const st = statusOf(r);
      if (show === "current" && !["active", "expiring"].includes(st)) return false;
      if (show && show !== "current" && st !== show) return false;
      return !q || [r.fullName, r.role, r.place, r.county, r.explainedBy].some((v) => String(v || "").toLowerCase().includes(q));
    });
    $("[data-list]").innerHTML = rows.length ? rows.map((r) => recordHtml(r, { canWithdraw })).join("")
      : emptyState(all.length ? "Nothing matches" : "No signed forms yet", all.length ? "Try another search, or show all." : "Forms field officers record appear here.");
  };
  async function load() {
    try {
      all = (await apiGet("/consents")).consents || [];
      paint();
    } catch (err) {
      $("[data-list]").innerHTML = errorState(friendlyError(err), load);
    }
  }
  $("#cn_q").addEventListener("input", paint);
  $("#cn_show").addEventListener("change", paint);
  el.addEventListener("click", async (e) => {
    const rec = e.target.closest(".consent-rec");
    if (!rec) return;
    const r = all.find((x) => x.id === rec.dataset.id);
    if (e.target.closest("[data-print]")) {
      // Only this form's page is printed (app.css, @media print).
      rec.open = true;
      rec.classList.add("printing");
      document.body.classList.add("consent-printing");
      window.print();
      document.body.classList.remove("consent-printing");
      rec.classList.remove("printing");
    }
    if (e.target.closest("[data-withdraw]") && r) {
      const ok = await confirmDialog({
        title: `Record that ${r.fullName} withdrew consent?`,
        body: "HPF stops new uses and removes what it controls within 14 days. The signed form stays in the archive, marked withdrawn.",
        confirmLabel: "Record withdrawal", danger: true,
      });
      if (!ok) return;
      try {
        const { consent } = await apiSend("POST", `/consents/${encodeURIComponent(r.id)}/withdraw`, {});
        all = all.map((x) => (x.id === consent.id ? consent : x));
        paint();
        toast("Withdrawal recorded", `${r.fullName}'s form is marked withdrawn.`);
      } catch (err) {
        toast("Not recorded", friendlyError(err), "error");
      }
    }
  });
  load();
}
