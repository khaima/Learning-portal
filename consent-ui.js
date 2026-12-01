/* ============================================================
   HPF Digital Learning Portal — consent forms.

   HPF's paper media consent forms on screen, laid out as HPF printed them —
   the logo and title at the top of each page, the numbered sections, the
   shaded boxes, the address at the foot — with page 2 word for word, as its
   table:
     Form 1  Media Consent Form – Parents and Guardians, for up to three
             children (3 years, or until the child turns 18);
     Form 2  Media Consent Form – Adults (5 years).

   Field officers fill page 1 in with the signer on a phone or tablet
   (renderConsentCapture): who they are (and their children), the uses they
   agree to — tapping one crosses it out, as on paper — the box they tick,
   and a signature drawn on screen or a photo of their thumbprint. Each form
   is one signed record (POST /consents; consent.ts checks it).

   The Education Team and M&E read every record in their area
   (renderConsentArchive): each as its filled-in page 1, with its signature,
   to read or print. The Education Team records a withdrawal when someone
   changes their mind. Nothing is deleted.
   ============================================================ */
import { esc, errorState, friendlyError, toast, confirmDialog, emptyState } from "./util.js";
import { apiGet, apiSend } from "./api.js";

const SHARED = {
  infoTitle: "Information for you – please keep this page",
  infoIntro: "What HPF does with photos and stories, and your rights under Kenya’s Data Protection Act, 2019.",
  contact: "Programme Director, Patriciah Muigai  ·  +254 768 262 680  ·  infomailkenya@humanpractice.org  ·  HPF office, Nanyuki",
  footer: "Human Practice Foundation  ·  P.O. Box 2011-10400, Nanyuki, Kenya  ·  +254 768 262 680  ·  infomailkenya@humanpractice.org",
  instructions: "Fill in this page, tick the box and sign. Give this page back to HPF and keep page 2.",
};
const STORED = "On secure online services that may keep data outside Kenya: Dropbox (storage) and Mailchimp, in the United States (donor emails). Signed forms are kept in a locked cabinet at the HPF office in Nanyuki.";
const CHANGE_MIND = "Tell any HPF staff member, phone or write to the office, at any time. You don’t need to give a reason. HPF stops new uses and removes what it controls within 14 days. Emails already sent, and copies others have made online, may not be removable.";
const RIGHTS = "You can ask HPF at any time to tell you what we hold, give you a copy, correct it, stop using it or delete it. HPF gives you a copy within 7 days and does everything else within 14 days. If you are not happy with HPF’s answer, you can complain to the Office of the Data Protection Commissioner (ODPC), www.odpc.go.ke.";
const WHO_SEES = "HPF staff in Kenya and HPF’s communications team in Denmark, who check and publish it. Donors, unless you crossed out donor updates. Anyone, for the website, social media, fundraising and the media.";

/** The paper forms' own words, kept as HPF wrote them. */
export const CONSENT_FORMS = [
  {
    ...SHARED,
    id: "media-parents-2027", formNo: "Form 1  ·  2027", short: "Form 1 · Parents and guardians", children: true, years: 3,
    title: "Media Consent Form – Parents and Guardians",
    forWhom: "",
    intro: "Human Practice Foundation (HPF) would like to use photos, videos, interviews and short stories of your child to show how HPF’s school programmes help children learn. You decide. Saying no will not affect your child in any way.",
    uses: [
      { key: "donor_updates", label: "Donor updates", detail: "emails to the donors who support your child’s school" },
      { key: "web_social", label: "HPF website and social media", detail: "first name only, never with your home or village" },
      { key: "fundraising", label: "HPF fundraising", detail: "in Kenya, Denmark and other countries" },
      { key: "news_media", label: "Newspapers, radio and TV", detail: "in Kenya or abroad" },
    ],
    agree: "Yes, I agree to HPF using my child’s photos, videos and stories in the ways listed above, except any I have crossed out, for 3 years or until my child turns 18. This includes sending them to HPF in Denmark and storing them online outside Kenya (see page 2). I am the child’s parent or guardian, and this form was explained to me.",
    info: [
      ["Who we are", "Human Practice Foundation (HPF) Kenya, part of Human Practice Foundation, a Danish charity that builds schools and runs education programmes in Kenya. HPF Kenya is responsible for your child’s data."],
      ["What we collect", "Your child’s name, grade and school; photos, videos and voice recordings; short stories and quotes. Your name, relationship and phone number. We do not collect ID numbers or home addresses."],
      ["Why", "To show the donors who fund your child’s school, and the public, how HPF’s programmes help children learn, and to raise money for more schools. Only for the uses you agreed to."],
      ["Who sees it", WHO_SEES],
      ["Where it is stored", STORED],
      ["The risks, and how we protect your child", "Content published online can be seen anywhere in the world, and others may copy or share it. Countries outside Kenya may have different data protection laws. To protect your child, HPF: never publishes a child’s full name with their photo and school or village in public; never publishes your phone number or address; never shares health, family or home details; only photographs children who are fully dressed, and shows them with dignity; never uses AI to create or change your child’s image; limits access to named staff; and HPF Kenya and HPF Denmark have agreed in writing to protect it."],
      ["How long", "Your consent lasts 3 years, or until your child turns 18. After that, HPF uses nothing new without your signature again. Forms are kept while the content is in use, plus 2 years, then destroyed."],
      ["You don’t have to agree", "Signing is your free choice. You can agree to all the uses, cross out any you don’t want, or not sign at all. None of this affects your child or family."],
      ["Changing your mind", CHANGE_MIND],
      ["Your rights", RIGHTS],
    ],
  },
  {
    ...SHARED,
    id: "media-adults-2027", formNo: "Form 2  ·  2027", short: "Form 2 · Adults", children: false, years: 5,
    title: "Media Consent Form – Adults",
    forWhom: "For teachers, parents, community members, partners and other adults aged 18 or over.",
    intro: "Human Practice Foundation (HPF) would like to use photos, videos, interviews and short stories of you to show the work of HPF’s programmes. You decide. Saying no will not affect your work or involvement with HPF.",
    uses: [
      { key: "donor_updates", label: "Donor updates", detail: "emails to the donors who support your school or programme" },
      { key: "web_social", label: "HPF website and social media", detail: "humanpractice.org, Facebook, Instagram and LinkedIn" },
      { key: "fundraising", label: "HPF fundraising", detail: "in Kenya, Denmark and other countries" },
      { key: "news_media", label: "Newspapers, radio and TV", detail: "in Kenya or abroad" },
    ],
    agree: "Yes, I agree to HPF using my photos, videos and stories in the ways listed above, except any I have crossed out, for 5 years. This includes sending them to HPF in Denmark and storing them online outside Kenya (see page 2). I am 18 or over, and this form was explained to me.",
    info: [
      ["Who we are", "Human Practice Foundation (HPF) Kenya, part of Human Practice Foundation, a Danish charity that builds schools and runs education programmes in Kenya. HPF Kenya is responsible for your data."],
      ["What we collect", "Your name, role, school or place and phone number; photos, videos and voice recordings; short stories and quotes. We do not collect ID numbers or home addresses."],
      ["Why", "To show donors and the public the work of HPF’s programmes, and to raise money for more schools. Only for the uses you agreed to."],
      ["Who sees it", WHO_SEES],
      ["Where it is stored", STORED],
      ["The risks, and how we protect you", "Content published online can be seen anywhere in the world, and others may copy or share it. Countries outside Kenya may have different data protection laws. HPF never publishes your phone number or address, never shares health, family or home details without discussing it with you first, never uses AI to create or change your image, limits access to named staff, and HPF Kenya and HPF Denmark have agreed in writing to protect it."],
      ["How long", "Your consent lasts 5 years. After that, HPF uses nothing new without your signature again. Forms are kept while the content is in use, plus 2 years, then destroyed."],
      ["You don’t have to agree", "Signing is your free choice. You can agree to all the uses, cross out any you don’t want, or not sign at all. None of this affects your work or involvement with HPF."],
      ["Changing your mind", CHANGE_MIND],
      ["Your rights", RIGHTS],
    ],
  },
];
/** Form 3: a request to withdraw consent, filled in by the person or recorded by HPF staff. */
export const WITHDRAWAL = {
  footer: SHARED.footer,
  id: "media-withdrawal-2027", formNo: "Form 3  ·  2027", short: "Form 3 · Withdrawal", withdrawal: true,
  title: "Media Consent Withdrawal Form",
  intro: "Can be filled in by the person withdrawing consent, or by HPF staff on their behalf after a request made in person or by phone.",
  uses: [
    { key: "donor_updates", label: "Donor updates", detail: "" },
    { key: "web_social", label: "Website and social media", detail: "" },
    { key: "fundraising", label: "Fundraising", detail: "" },
    { key: "news_media", label: "Newspapers, radio and TV", detail: "" },
  ],
  next: [
    "HPF confirms the identity of the person making the request.",
    "Within 5 working days of that check, and always within 14 days of the request, HPF stops all new uses and removes the content it controls: website, social media, the Mailchimp archive, Dropbox and the photo library. HPF also asks partners who received it to remove it. Emails already sent, and copies made by others outside HPF’s control, cannot be recalled.",
    "HPF confirms in writing, by letter or SMS, what has been removed.",
    "Questions or concerns: Programme Director, Patriciah Muigai, +254 768 262 680. If you are not happy with how HPF handled your request, you can complain to the Office of the Data Protection Commissioner (www.odpc.go.ke).",
  ],
};
const ALL_FORMS = [...CONSENT_FORMS, WITHDRAWAL];
const FORM_BY_ID = Object.fromEntries(ALL_FORMS.map((f) => [f.id, f]));

/** The wording the Education Team has published (GET /consents/forms): form → version → it.
    Version 1 of each form is the wording above. */
let PUBLISHED = {};
async function loadWording() {
  try {
    const { versions } = await apiGet("/consents/forms");
    PUBLISHED = {};
    for (const v of versions || []) (PUBLISHED[v.template] ||= {})[v.version] = v;
  } catch { /* the built-in wording still works */ }
}
/** A form as worded in one version: the latest when none is given. */
function worded(id, version) {
  const base = FORM_BY_ID[id] || CONSENT_FORMS[1];
  const published = PUBLISHED[base.id] || {};
  const v = version ?? Math.max(1, ...Object.keys(published).map(Number));
  const pub = v > 1 ? published[v] : null;
  return pub ? { ...base, ...pub.content, version: v } : { ...base, version: 1 };
}
const formOf = (r) => worded(r.template, r.templateVersion || 1);
const AGREES_TEXT = { yes: "Yes", no: "No", under7: "Under 7" };
const GRADES = ["PP1", "PP2", ...Array.from({ length: 9 }, (_, i) => `Grade ${i + 1}`)];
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
/** A parent's consent also ends when the child turns 18 (Form 1). */
const EXPIRY_NOTE = "Consent also ends when the child turns 18, if that is sooner.";
const STATUS_TEXT = { active: "In force", expiring: "Expires within 6 months", expired: "Expired", withdrawn: "Withdrawn" };
function statusOf(r, day = today()) {
  if (r.withdrawnAt) return "withdrawn";
  if (r.expiresOn < day) return "expired";
  return r.expiresOn <= new Date(Date.parse(`${day}T00:00:00Z`) + 183 * 864e5).toISOString().slice(0, 10) ? "expiring" : "active";
}
const usesText = (f, uses) => (uses || []).map((u) => f.uses.find((x) => x.key === u)?.label || u).join(", ");
const whoText = (r) => (r.children?.length ? `${r.fullName} for ${r.children.map((k) => k.name).join(", ")}` : r.fullName);

/* ------------------------------------------------------------ the paper forms' pages */

/** One page of a form: the logo and title at the top, HPF's address at the foot. */
function sheet(f, inner, label) {
  return `<section class="cf-sheet" aria-label="${esc(`${f.short}, ${label}`)}">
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
const kidsHead = `<thead><tr><th scope="col">Child’s full name</th><th scope="col">Grade</th><th scope="col">For staff: child agrees? (age 7+)</th></tr></thead>`;

/** Page 2, word for word: what HPF does with photos and stories, and the signer's rights. */
function page2Html(f) {
  return sheet(f, `<h2 class="cf-title cf-title-2">${esc(f.infoTitle)}</h2>
    <p class="cf-sub">${esc(f.infoIntro)}</p>
    <table class="cf-info"><tbody>${f.info.map(([h, t]) => `<tr><th scope="row">${esc(h)}</th><td>${esc(t)}</td></tr>`).join("")}</tbody></table>
    <p class="cf-contact"><b>Contact:</b>  ${esc(f.contact)}</p>`, "page 2");
}

/** Page 1 as signed: what was agreed, the way it was filled in. */
function filledHtml(r) {
  const f = formOf(r);
  const agreed = new Set(r.uses || []);
  const lbl = (t) => `<span>${esc(t)}</span>`;
  const place = `${r.place}${r.county ? ` · ${r.county} County` : ""}`;
  const sig = r.signatureUrl
    ? `<img class="cf-sigimg" src="${esc(r.signatureUrl)}" alt="${esc(r.fullName)}'s ${r.signatureKind === "thumbprint" ? "thumbprint" : "signature"}" loading="lazy">`
    : `<p class="cf-hint">The signature couldn't be loaded just now.</p>`;
  let n = 0;
  const details = f.children
    ? `${heading(++n, "Your details")}
      <div class="cf-row">${line(lbl("Your full name:"), said(r.fullName), 5638)}${line(lbl("Relationship to the child:"), said(r.role), 4000)}</div>
      <div class="cf-row">${line(lbl("School:"), said(place), 5638)}${line(lbl("Phone (optional):"), said(r.phone), 4000)}</div>
      ${heading(++n, "Your child or children")}
      <table class="cf-kids">${kidsHead}<tbody>${[0, 1, 2].map((i) => {
        const k = (r.children || [])[i] || {};
        return `<tr><td><span class="cf-kid-n">${i + 1}</span>${esc(k.name || "")}</td><td>${esc(k.grade || "")}</td><td>${esc(AGREES_TEXT[k.agrees] || "")}</td></tr>`;
      }).join("")}</tbody></table>`
    : `${heading(++n, "Your details")}
      ${line(lbl("Full name:"), said(r.fullName))}
      <div class="cf-row">${line(lbl("Role (e.g. teacher, parent):"), said(r.role), 5638)}${line(lbl("Phone (optional):"), said(r.phone), 4000)}</div>
      ${line(lbl("School, group or place:"), said(place))}`;
  return sheet(f, `<h2 class="cf-title">${esc(f.title)}</h2>
    <p class="cf-sub">${esc([f.forWhom, f.instructions].filter(Boolean).join(" "))}</p>
    <p class="cf-intro">${esc(f.intro)}</p>
    ${details}
    ${heading(++n, "Where HPF may use them")}
    <div class="cf-box">${f.uses.map((u) => {
      const gone = (r.usesWithdrawn || []).includes(u.key);
      return `<div class="cf-use${agreed.has(u.key) ? (gone ? " cf-withdrawn" : "") : " cf-crossed"}"><b>${esc(u.label)}</b>  –  ${esc(u.detail)}${!agreed.has(u.key) ? `<span class="sr-only"> (crossed out)</span>` : gone ? `<span class="cf-gone">withdrawn later (Form 3)</span>` : ""}</div>`;
    }).join("")}</div>
    ${heading(++n, "Tick the box and sign")}
    <div class="cf-agree"><span class="cf-tick is-ticked" role="img" aria-label="Ticked"></span><span>${esc(f.agree)}</span></div>
    <div class="cf-row cf-signrow">
      <div class="cf-sig" style="flex:6138 1 0"><div class="cf-sig-head"><span>${r.signatureKind === "thumbprint" ? "Signature or thumbprint: (thumbprint)" : "Signature or thumbprint:"}</span></div>${sig}</div>
      ${line(lbl("Date:"), said(fmtDay(r.signedOn)), 3500)}</div>
    <div class="cf-box cf-staff"><b class="cf-staff-title">For HPF staff</b>
      <div class="cf-row">${line(lbl("Explained by:"), said(r.explainedBy), 3900)}${line(lbl("Language used:"), said(r.language), 2900)}${line(lbl("Date:"), said(fmtDay(r.signedOn)), 2400)}</div>
      ${f.children
        ? `<div class="cf-row">${line(lbl("Signer checked against school records by:"), said(r.recordsCheckedBy), 5600)}${line(lbl("Consent expires on:"), said(fmtDay(r.expiresOn)), 3600)}</div>
           <p class="cf-hint cf-expiry-note">${esc(EXPIRY_NOTE)}</p>
           ${line(lbl("Entered in the consent database on:"), said(fmtDay(String(r.enteredAt || "").slice(0, 10))))}`
        : `<div class="cf-row">${line(lbl("Consent expires on:"), said(fmtDay(r.expiresOn)), 3800)}${line(lbl("Entered in the consent database on:"), said(fmtDay(String(r.enteredAt || "").slice(0, 10))), 5400)}</div>`}
    </div>`, "page 1");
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

/** Page 1 to fill in, for one form. */
function blankHtml(f, { user, schools }) {
  const lbl = (id, t) => `<label for="${id}">${esc(t)}</label>`;
  const schoolSelect = `<select id="cf_school"><option value="">${f.children ? "Another place (write it below)" : "Another group or place (write it below)"}</option>
    ${schools.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.code)})</option>`).join("")}</select>`;
  const placeLine = `<div data-place>${line(lbl("cf_place", f.children ? "School or place:" : "Group or place:"), `<input id="cf_place" maxlength="200" placeholder="${f.children ? "e.g. a school not on your list" : "e.g. a parents' group, a church, a village"}">`)}</div>`;
  let n = 0;
  const details = f.children
    ? `${heading(++n, "Your details")}
      <div class="cf-row">${line(lbl("cf_name", "Your full name:"), `<input id="cf_name" autocomplete="off" maxlength="200" required>`, 5638)}${line(lbl("cf_role", "Relationship to the child:"), `<input id="cf_role" maxlength="100" list="cf_relations" required>`, 4000)}</div>
      <div class="cf-row">${line(lbl("cf_school", "School:"), schoolSelect, 5638)}${line(lbl("cf_phone", "Phone (optional):"), `<input id="cf_phone" type="tel" inputmode="tel" maxlength="30">`, 4000)}</div>
      ${placeLine}
      ${heading(++n, "Your child or children")}
      <table class="cf-kids">${kidsHead}<tbody>${[1, 2, 3].map((i) => `<tr data-kid>
        <td data-label="Child’s full name"><span class="cf-kid-n">${i}</span><input data-kid-name maxlength="200" aria-label="Child ${i}: full name"></td>
        <td data-label="Grade"><input data-kid-grade maxlength="30" list="cf_grades" aria-label="Child ${i}: grade"></td>
        <td data-label="For staff: child agrees? (age 7+)"><select data-kid-agrees aria-label="Child ${i}: for staff, does the child agree? (age 7 and over)">
          <option value=""></option><option value="yes">Yes</option><option value="no">No</option><option value="under7">Under 7</option></select></td></tr>`).join("")}</tbody></table>
      <datalist id="cf_grades">${GRADES.map((g) => `<option>${g}</option>`).join("")}</datalist>
      <datalist id="cf_relations"><option>Mother</option><option>Father</option><option>Guardian</option><option>Grandmother</option><option>Grandfather</option></datalist>`
    : `${heading(++n, "Your details")}
      ${line(lbl("cf_name", "Full name:"), `<input id="cf_name" autocomplete="off" maxlength="200" required>`)}
      <div class="cf-row">${line(lbl("cf_role", "Role (e.g. teacher, parent):"), `<input id="cf_role" maxlength="100" required>`, 5638)}${line(lbl("cf_phone", "Phone (optional):"), `<input id="cf_phone" type="tel" inputmode="tel" maxlength="30">`, 4000)}</div>
      ${line(lbl("cf_school", "School, group or place:"), schoolSelect)}
      ${placeLine}`;
  const staffRows = f.children
    ? `<div class="cf-row">${line(lbl("cf_checked", "Signer checked against school records by:"), `<input id="cf_checked" maxlength="120">`, 5600)}
         ${line("<span>Consent expires on:</span>", `<span class="cf-val" data-expires></span>`, 3600)}</div>
       <p class="cf-hint cf-expiry-note">${esc(EXPIRY_NOTE)}</p>
       ${line("<span>Entered in the consent database on:</span>", `<span class="cf-val">when it's saved</span>`)}`
    : `<div class="cf-row">${line("<span>Consent expires on:</span>", `<span class="cf-val" data-expires></span>`, 3800)}
         ${line("<span>Entered in the consent database on:</span>", `<span class="cf-val">when it's saved</span>`, 5400)}</div>`;
  return sheet(f, `<h2 class="cf-title">${esc(f.title)}</h2>
    <p class="cf-sub">${esc([f.forWhom, "Fill in this page together, tick the box and sign. Read page 2 with them first."].filter(Boolean).join(" "))}</p>
    <p class="cf-intro">${esc(f.intro)}</p>
    ${details}
    ${heading(++n, "Where HPF may use them")}
    <div class="cf-box">${f.uses.map((u) => `<label class="cf-use"><input class="sr-only" type="checkbox" name="cf_use" value="${esc(u.key)}" checked><span><b>${esc(u.label)}</b>  –  ${esc(u.detail)}</span></label>`).join("")}</div>
    <p class="cf-note">Don’t want one of these? Tap it to cross it out before you sign, like this:  <s>Newspapers, radio and TV</s></p>
    ${heading(++n, "Tick the box and sign")}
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
      ${staffRows}
    </div>
    <datalist id="cf_langs"><option>English</option><option>Kiswahili</option><option>Maa</option><option>Kikuyu</option><option>Kimeru</option></datalist>`, "page 1");
}

export async function renderConsentCapture(el, { user }) {
  let schools = [];
  try { schools = (await apiGet("/schools")).schools || []; } catch { /* the place can still be written in */ }
  await loadWording();
  let myConsents = []; // the signed forms a withdrawal can name
  const customs = await loadCustomForms(); // the forms the Education Team designed, in use
  el.innerHTML = `
    <p class="field-hint" style="margin-top:0">Fill the form in with the person on this device, one form at a time. Each signed form is saved as its own record, and needs a connection to send.</p>
    <div class="cf-choose" role="group" aria-label="Which form">${[...ALL_FORMS, ...customs].map((f, i) =>
      `<button type="button" class="btn ${i ? "btn-outline" : "btn-primary"}" data-choose="${esc(f.id)}" aria-pressed="${i ? "false" : "true"}">${esc(f.short)}</button>`).join("")}</div>
    <div data-form-host></div>
    <div class="consent-mine"><h3>Consents you've recorded</h3><div data-mine><div data-skeleton="list"></div></div></div>`;
  const host = el.querySelector("[data-form-host]");
  let current = CONSENT_FORMS[0];

  const open = (f) => {
    current = f;
    for (const b of el.querySelectorAll("[data-choose]")) {
      const on = b.dataset.choose === f.id;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("btn-primary", on);
      b.classList.toggle("btn-outline", !on);
    }
    if (f.custom) {
      host.innerHTML = customBlankHtml(f, { schools });
      wireCustom(host, f, { onSaved: () => { open(f); el.scrollIntoView({ block: "start" }); loadMine(); } });
      return;
    }
    const w = worded(f.id); // the latest wording: the version this form is filled in on
    if (w.withdrawal) {
      host.innerHTML = withdrawalFormHtml(w, { user, schools, consents: myConsents });
      wireWithdrawal(host, w, { consents: myConsents, onSaved: () => { open(f); el.scrollIntoView({ block: "start" }); loadMine(); } });
      return;
    }
    host.innerHTML = `<form class="cf-form" novalidate>${blankHtml(w, { user, schools })}
      <button type="submit" class="btn btn-primary btn-block cf-save">Save signed consent</button></form>${page2Html(w)}`;
    wire(w);
  };
  el.querySelectorAll("[data-choose]").forEach((b) => b.addEventListener("click", async () => {
    const f = FORM_BY_ID[b.dataset.choose] || customs.find((x) => x.id === b.dataset.choose);
    if (!f || f === current) return;
    const started = [...host.querySelectorAll("input:not([readonly]):not([type=checkbox]):not([type=date]):not([type=file])")].some((i) => i.value.trim());
    if (started && !(await confirmDialog({ title: `Switch to ${f.short}?`, body: "What you've filled in on this form is cleared.", confirmLabel: "Switch form" }))) return;
    open(f);
  }));

  function wire(f) {
    const form = host.querySelector("form");
    const $ = (s) => host.querySelector(s);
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
      const children = f.children ? [...form.querySelectorAll("[data-kid]")].map((row) => ({
        name: row.querySelector("[data-kid-name]").value, grade: row.querySelector("[data-kid-grade]").value, agrees: row.querySelector("[data-kid-agrees]").value,
      })).filter((k) => k.name.trim() || k.grade.trim()) : undefined;
      const body = {
        template: f.id, templateVersion: f.version, fullName: $("#cf_name").value, role: $("#cf_role").value, phone: $("#cf_phone").value,
        schoolId: school.value || null, place: school.value ? "" : $("#cf_place").value, children,
        checkedBy: f.children ? $("#cf_checked").value : undefined,
        uses: [...form.querySelectorAll('[name="cf_use"]:checked')].map((i) => i.value),
        agreed: $("#cf_agree").checked, signedOn: date.value, language: $("#cf_lang").value,
        signatureKind: thumb ? "thumbprint" : "drawn", signature: thumb || (drawn ? pad.toDataURL("image/png") : ""),
      };
      if (f.children && !children.length) { toast("No child named", "Write the child's full name in the table.", "error"); return; }
      if (!body.agreed) { toast("The box isn't ticked", "They tick it to agree. If they don't agree, don't save a form.", "error"); return; }
      if (!body.signature) { toast("Not signed yet", "Ask them to sign above the line, or attach a photo of their thumbprint.", "error"); return; }
      const btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      try {
        await apiSend("POST", "/consents", body);
        toast("Consent saved", `${body.fullName.trim()}'s signed form is in the consent archive.`);
        open(f); // a fresh, empty form
        el.scrollIntoView({ block: "start" });
        loadMine();
      } catch (err) {
        toast("Not saved", friendlyError(err), "error");
        btn.disabled = false;
      }
    });
  }

  async function loadMine() {
    const box = el.querySelector("[data-mine]");
    try {
      const [{ consents, withdrawals = [] }, { submissions = [] }] = await Promise.all([apiGet("/consents"), apiGet("/custom-form-submissions").catch(() => ({}))]);
      myConsents = consents;
      box.innerHTML = (consents.length
        ? `<ul class="consent-mine-list">${consents.map((r) => `<li><b>${esc(whoText(r))}</b> · ${esc(r.role)} · ${esc(r.place)}
            <span class="field-hint">${esc(formOf(r).short)} · signed ${esc(fmtDay(r.signedOn))} · ${esc(usesText(formOf(r), r.uses))} · <span class="pill">${esc(STATUS_TEXT[statusOf(r)])}</span></span></li>`).join("")}</ul>`
        : emptyState("None yet", "Each form you save appears here."))
        + (withdrawals.length ? `<h4 class="consent-mine-sub">Withdrawals you've recorded</h4><ul class="consent-mine-list">${withdrawals.map((w) => `<li><b>${esc(w.requesterName)}</b> for ${esc(w.subjectName)} · ${esc(w.place)}
            <span class="field-hint">Form 3 · received ${esc(fmtDay(w.receivedOn))} · ${esc(w.scope === "all" ? "all uses" : usesText(WITHDRAWAL, w.uses))} · <span class="pill">${esc(wdStatus(w))}</span></span></li>`).join("")}</ul>` : "");
      if (submissions.length) {
        box.insertAdjacentHTML("beforeend", `<h4 class="consent-mine-sub">Other forms you've filled in</h4><ul class="consent-mine-list">${submissions.map((s) => {
          const c = customs.find((x) => x.formId === s.formId);
          return `<li><b>${esc(c?.title || "A designed form")}</b> · ${esc(s.place || "")}<span class="field-hint">Filled in ${esc(fmtDay(String(s.enteredAt || "").slice(0, 10)))} · version ${s.version}</span></li>`;
        }).join("")}</ul>`);
      }
    } catch (err) {
      box.innerHTML = errorState(friendlyError(err), loadMine);
    }
  }
  await loadMine();
  open(CONSENT_FORMS[0]);
}

/* ------------------------------------------------------------ Form 3: withdrawals */

const KIND_TEXT = { parent: "Parent", guardian: "Guardian", self: "The person themselves (adult)" };
const CHANNEL_TEXT = { in_person: "in person", phone: "by phone", writing: "in writing" };
const METHOD_TEXT = { letter: "letter", sms: "SMS" };
/** Where a withdrawal has got to: the staff box, as the Education Team completes it. */
const wdStatus = (w) => (w.removalCompletedOn ? "Removal completed" : w.identityVerifiedOn ? "Identity verified" : "Received");
/** A box to tick, as on paper: ☐, and ☑ once ticked. */
const choice = (name, value, text, type = "radio") =>
  `<label class="cf-choice"><input class="sr-only" type="${type}" name="${name}" value="${esc(value)}"><span class="cf-box-glyph" aria-hidden="true"></span>${esc(text)}</label>`;
const ticked = (on, text) =>
  `<span class="cf-choice"><span class="cf-box-glyph${on ? " is-ticked" : ""}" aria-hidden="true"></span>${esc(text)}${on ? `<span class="sr-only"> (ticked)</span>` : ""}</span>`;

/** A signature box: drawn with a finger or stylus, or a photo of a thumbprint instead. */
function signaturePad(root) {
  const pad = root.querySelector(".cf-pad"), ctx = pad.getContext("2d");
  const img = root.querySelector(".cf-thumb"), hint = root.querySelector("[data-sign-hint]"), file = root.querySelector("[data-thumb-input]");
  const HINT = hint.textContent;
  let drawn = false, thumb = null, last = null;
  const clear = () => {
    ctx.fillStyle = "#fff"; // white, so the saved signature reads on any background
    ctx.fillRect(0, 0, pad.width, pad.height);
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#212721";
    drawn = false;
  };
  const reset = () => { thumb = null; clear(); pad.hidden = false; img.hidden = true; file.value = ""; hint.textContent = HINT; };
  clear();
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
  root.querySelector("[data-clear]").addEventListener("click", reset);
  file.addEventListener("change", async () => {
    if (!file.files?.[0]) return;
    try { thumb = await shrink(file.files[0]); } catch (err) { toast("Couldn't use that photo", `${err.message}. Take it again.`, "error"); return; }
    img.src = thumb; img.hidden = false; pad.hidden = true;
    hint.textContent = "Thumbprint photo attached. Clear it to sign above the line instead.";
  });
  return { value: () => thumb || (drawn ? pad.toDataURL("image/png") : ""), kind: () => (thumb ? "thumbprint" : "drawn"), reset };
}

/** Form 3 to fill in: by a field officer, or by the Education Team at the office. */
function withdrawalFormHtml(f, { user, schools, consents = [] }) {
  const lbl = (id, t) => `<label for="${id}">${esc(t)}</label>`;
  const open = consents.filter((r) => !r.withdrawnAt);
  return `<form class="cf-form" novalidate>${sheet(f, `<h2 class="cf-title">${esc(f.title)}</h2>
    <p class="cf-sub">${esc(f.intro)}</p>
    ${heading("A", "Who is withdrawing consent")}
    ${line(lbl("wd_name", "Full name:"), `<input id="wd_name" autocomplete="off" maxlength="200" required>`)}
    <div class="cf-choices" role="radiogroup" aria-label="Who is withdrawing consent">${Object.entries(KIND_TEXT).map(([k, t]) => choice("wd_kind", k, t)).join("")}</div>
    <div class="cf-row">${line(lbl("wd_phone", "Phone:"), `<input id="wd_phone" type="tel" inputmode="tel" maxlength="30">`, 5638)}${line(lbl("wd_received", "Date request received:"), `<input id="wd_received" type="date" required>`, 4000)}</div>
    <div class="cf-choices" role="radiogroup" aria-label="How the request was made"><span>Request made:</span>${Object.entries(CHANNEL_TEXT).map(([k, t]) => choice("wd_channel", k, t)).join("")}</div>
    ${heading("B", "Whose content")}
    <div class="cf-row">${line(lbl("wd_subject", "Child’s or adult’s full name:"), `<input id="wd_subject" maxlength="200" required>`, 6638)}${line(lbl("wd_grade", "Grade / class:"), `<input id="wd_grade" maxlength="60" list="wd_grades">`, 3000)}</div>
    ${line(lbl("wd_school", "School or location:"), `<select id="wd_school"><option value="">Another location (write it below)</option>${schools.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.code)})</option>`).join("")}</select>`)}
    <div data-wd-place>${line(lbl("wd_place", "Location:"), `<input id="wd_place" maxlength="200">`)}</div>
    ${line(lbl("wd_content", "Any content they mentioned (e.g. a post, video or date):"), `<input id="wd_content" maxlength="1000">`)}
    ${line(lbl("wd_consent", "Their signed consent form, if it is in the portal:"), `<select id="wd_consent"><option value="">Not in the portal, or not sure</option>${open.map((r) => `<option value="${esc(r.id)}">${esc(whoText(r))} · ${esc(formOf(r).short)} · signed ${esc(fmtDay(r.signedOn))}</option>`).join("")}</select>`)}
    ${heading("C", "What is withdrawn")}
    <div class="cf-choices">${choice("wd_all", "all", "All uses", "checkbox")}</div>
    <p class="cf-or">or only these uses:</p>
    <div class="cf-choices">${f.uses.map((u) => choice("wd_use", u.key, u.label, "checkbox")).join("")}</div>
    ${heading("D", "What happens next")}
    ${(f.next || []).map((p) => `<p class="cf-next">${esc(p)}</p>`).join("")}
    ${heading("E", "Signature")}
    <div class="cf-row cf-signrow">
      <div class="cf-sig" style="flex:6638 1 0">
        <div class="cf-sig-head"><span>Signature or thumbprint of the person withdrawing:</span>
          <span class="consent-actions"><button type="button" class="btn btn-ghost q-small" data-clear>Clear</button>
          <label class="btn btn-outline q-small" for="wd_thumb">Thumbprint photo</label></span></div>
        <canvas class="cf-pad" width="600" height="200" role="img" aria-label="Signature box: sign with a finger or stylus"></canvas>
        <input id="wd_thumb" data-thumb-input type="file" accept="image/*" capture="environment" hidden>
        <img class="cf-thumb" alt="Thumbprint photo" hidden>
        <p class="cf-hint" data-sign-hint>Sign with a finger or stylus above the line. A written request needs it; one made in person or by phone can be recorded by you instead.</p>
      </div>
      ${line(lbl("wd_signed", "Date:"), `<input id="wd_signed" type="date">`, 3000)}
    </div>
    <p class="cf-or">or, if the request was made in person or by phone:</p>
    <div class="cf-row">${line("<span>Recorded by (HPF staff name and signature):</span>", said(user?.fullName || "you, when it's saved"), 6638)}${line("<span>Date:</span>", said(fmtDay(today())), 3000)}</div>
    <div class="cf-box cf-staff"><b class="cf-staff-title">For HPF staff</b>
      <p class="cf-hint">The Education Team completes this in the consent archive as the removal goes ahead: identity verified, content found, removal completed, confirmation sent, consent database updated.</p></div>
    <datalist id="wd_grades">${GRADES.map((g) => `<option>${g}</option>`).join("")}</datalist>`, "page 1")}
    <button type="submit" class="btn btn-primary btn-block cf-save">Save withdrawal request</button></form>`;
}

function wireWithdrawal(root, f, { consents = [], onSaved }) {
  const $ = (s) => root.querySelector(s);
  const form = $("form"), sig = signaturePad(root);
  const school = $("#wd_school"), placeField = $("[data-wd-place]");
  school.addEventListener("change", () => { placeField.hidden = !!school.value; });
  const all = $('[name="wd_all"]'), uses = [...root.querySelectorAll('[name="wd_use"]')];
  all.addEventListener("change", () => { if (all.checked) uses.forEach((u) => { u.checked = false; }); });
  uses.forEach((u) => u.addEventListener("change", () => { if (u.checked) all.checked = false; }));
  for (const id of ["#wd_received", "#wd_signed"]) { $(id).value = today(); $(id).max = today(); }
  // Naming their signed form fills in what it already says.
  $("#wd_consent").addEventListener("change", (e) => {
    const r = consents.find((x) => x.id === e.target.value);
    if (!r) return;
    if (!$("#wd_name").value) $("#wd_name").value = r.fullName;
    if (!$("#wd_subject").value) $("#wd_subject").value = r.children?.[0]?.name || r.fullName;
    if (!$("#wd_grade").value && r.children?.[0]?.grade) $("#wd_grade").value = r.children[0].grade;
    if (r.schoolId && [...school.options].some((o) => o.value === r.schoolId)) { school.value = r.schoolId; placeField.hidden = true; }
    else if (!$("#wd_place").value) $("#wd_place").value = r.place;
    if (!formOf(r).children) { const self = root.querySelector('[name="wd_kind"][value="self"]'); if (self) self.checked = true; }
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const picked = (n) => root.querySelector(`[name="${n}"]:checked`)?.value || "";
    const signature = sig.value();
    const body = {
      templateVersion: f.version, requesterName: $("#wd_name").value, requesterKind: picked("wd_kind"), phone: $("#wd_phone").value,
      receivedOn: $("#wd_received").value, channel: picked("wd_channel"), subjectName: $("#wd_subject").value, subjectGrade: $("#wd_grade").value,
      schoolId: school.value || null, place: school.value ? "" : $("#wd_place").value, contentMentioned: $("#wd_content").value,
      consentId: $("#wd_consent").value || null, scope: all.checked ? "all" : "some", uses: uses.filter((u) => u.checked).map((u) => u.value),
      signature: signature || undefined, signatureKind: sig.kind(), signedOn: signature ? $("#wd_signed").value : undefined,
    };
    if (!body.requesterKind) { toast("Who is withdrawing?", "Tick parent, guardian or the person themselves.", "error"); return; }
    if (!body.channel) { toast("How was the request made?", "Tick in person, by phone or in writing.", "error"); return; }
    if (!all.checked && !body.uses.length) { toast("What is withdrawn?", "Tick all uses, or the uses being withdrawn.", "error"); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const { withdrawal } = await apiSend("POST", "/consent-withdrawals", body);
      toast("Withdrawal recorded", `${body.requesterName.trim()}'s request is in the consent archive.${body.consentId ? " Their signed form is marked." : ""}`);
      onSaved?.(withdrawal);
    } catch (err) {
      toast("Not saved", friendlyError(err), "error");
      btn.disabled = false;
    }
  });
}

/** The staff box, as the Education Team completes it. */
function staffFormHtml(w) {
  const id = (k) => `s_${w.id}_${k}`;
  const inp = (k, label, type, grow) => line(`<label for="${id(k)}">${esc(label)}</label>`,
    `<input id="${id(k)}" data-k="${k}" type="${type}" value="${esc(w[k] || "")}"${type === "date" ? ` max="${today()}"` : ' maxlength="120"'}>`, grow);
  return `<form data-staff-form data-wid="${esc(w.id)}">
    <div class="cf-row">${inp("identityVerifiedBy", "Identity verified by:", "text", 5900)}${inp("identityVerifiedOn", "Date:", "date", 3300)}</div>
    ${line(`<label for="${id("contentFound")}">Content found (posts, files, updates):</label>`, `<textarea id="${id("contentFound")}" data-k="contentFound" rows="2" maxlength="2000">${esc(w.contentFound || "")}</textarea>`)}
    <div class="cf-row">${inp("removalCompletedOn", "Removal completed on:", "date", 4600)}${inp("confirmationSentOn", "Confirmation sent on:", "date", 2800)}
      ${line(`<label for="${id("confirmationMethod")}">by (letter / SMS):</label>`, `<select id="${id("confirmationMethod")}" data-k="confirmationMethod"><option value=""></option>${Object.entries(METHOD_TEXT).map(([k, t]) => `<option value="${k}"${w.confirmationMethod === k ? " selected" : ""}>${t}</option>`).join("")}</select>`, 1800)}</div>
    <div class="cf-row">${inp("databaseUpdatedBy", "Consent database updated by:", "text", 4600)}${inp("representative", "HPF representative signature:", "text", 4600)}</div>
    <div class="consent-actions"><button type="submit" class="btn btn-primary q-small">Save the staff box</button>${w.updatedAt ? `<span class="cf-hint">Last saved by ${esc(w.updatedBy || "")}, ${esc(fmtDay(String(w.updatedAt).slice(0, 10)))}</span>` : ""}</div>
  </form>`;
}

/** Form 3 as recorded: the request, and the staff box so far. */
function withdrawalFilledHtml(w, { canEdit = false } = {}) {
  const f = worded(WITHDRAWAL.id, w.templateVersion || 1);
  const lbl = (t) => `<span>${esc(t)}</span>`;
  const sig = w.signatureUrl
    ? `<img class="cf-sigimg" src="${esc(w.signatureUrl)}" alt="${esc(w.requesterName)}'s ${w.signatureKind === "thumbprint" ? "thumbprint" : "signature"}" loading="lazy">`
    : `<p class="cf-hint">${w.signatureKind ? "The signature couldn't be loaded just now." : "Not signed: recorded by HPF staff."}</p>`;
  const staff = canEdit ? staffFormHtml(w) : `
    <div class="cf-row">${line(lbl("Identity verified by:"), said(w.identityVerifiedBy), 5900)}${line(lbl("Date:"), said(fmtDay(w.identityVerifiedOn)), 3300)}</div>
    ${line(lbl("Content found (posts, files, updates):"), said(w.contentFound))}
    <div class="cf-row">${line(lbl("Removal completed on:"), said(fmtDay(w.removalCompletedOn)), 4600)}${line(lbl("Confirmation sent on (letter / SMS):"), said([fmtDay(w.confirmationSentOn), METHOD_TEXT[w.confirmationMethod] || ""].filter(Boolean).join(" · ")), 4600)}</div>
    <div class="cf-row">${line(lbl("Consent database updated by:"), said(w.databaseUpdatedBy), 4600)}${line(lbl("HPF representative signature:"), said(w.representative), 4600)}</div>`;
  const signed = !!w.signatureKind;
  return sheet(f, `<h2 class="cf-title">${esc(f.title)}</h2>
    <p class="cf-sub">${esc(f.intro)}</p>
    ${heading("A", "Who is withdrawing consent")}
    ${line(lbl("Full name:"), said(w.requesterName))}
    <div class="cf-choices">${Object.entries(KIND_TEXT).map(([k, t]) => ticked(w.requesterKind === k, t)).join("")}</div>
    <div class="cf-row">${line(lbl("Phone:"), said(w.phone), 5638)}${line(lbl("Date request received:"), said(fmtDay(w.receivedOn)), 4000)}</div>
    <div class="cf-choices"><span>Request made:</span>${Object.entries(CHANNEL_TEXT).map(([k, t]) => ticked(w.channel === k, t)).join("")}</div>
    ${heading("B", "Whose content")}
    <div class="cf-row">${line(lbl("Child’s or adult’s full name:"), said(w.subjectName), 6638)}${line(lbl("Grade / class:"), said(w.subjectGrade), 3000)}</div>
    ${line(lbl("School or location:"), said(`${w.place}${w.county ? ` · ${w.county} County` : ""}`))}
    ${line(lbl("Any content they mentioned (e.g. a post, video or date):"), said(w.contentMentioned))}
    ${heading("C", "What is withdrawn")}
    <div class="cf-choices">${ticked(w.scope === "all", "All uses")}</div>
    <p class="cf-or">or only these uses:</p>
    <div class="cf-choices">${f.uses.map((u) => ticked(w.scope === "some" && (w.uses || []).includes(u.key), u.label)).join("")}</div>
    ${heading("D", "What happens next")}
    ${(f.next || []).map((p) => `<p class="cf-next">${esc(p)}</p>`).join("")}
    ${heading("E", "Signature")}
    <div class="cf-row cf-signrow">
      <div class="cf-sig" style="flex:6638 1 0"><div class="cf-sig-head"><span>Signature or thumbprint of the person withdrawing:</span></div>${sig}</div>
      ${line(lbl("Date:"), said(fmtDay(w.signedOn)), 3000)}</div>
    <p class="cf-or">or, if the request was made in person or by phone:</p>
    <div class="cf-row">${line(lbl("Recorded by (HPF staff name and signature):"), said(signed ? "" : w.recordedBy), 6638)}${line(lbl("Date:"), said(signed ? "" : fmtDay(String(w.enteredAt || "").slice(0, 10))), 3000)}</div>
    <div class="cf-box cf-staff"><b class="cf-staff-title">For HPF staff</b>${staff}</div>`, "page 1");
}

function withdrawalRecHtml(w, { canEdit }) {
  return `<details class="consent-rec" data-wid="${esc(w.id)}">
    <summary><b>${esc(w.requesterName)}</b><span>for ${esc(w.subjectName)}</span><span>${esc(w.scope === "all" ? "All uses" : usesText(WITHDRAWAL, w.uses))}</span><span>Received ${esc(fmtDay(w.receivedOn))}</span><span class="pill">${esc(wdStatus(w))}</span></summary>
    ${withdrawalFilledHtml(w, { canEdit })}
    <div class="consent-actions"><button type="button" class="btn btn-outline q-small" data-print>Print</button></div>
  </details>`;
}

/* ------------------------------------------------------------ the forms' wording (Education Team) */

const WORDING_FIELDS = {
  consent: [["title", "Title", 1], ["forWhom", "Who it is for", 2], ["instructions", "The line under the title", 2], ["intro", "Opening words", 3],
    ["agree", "What they agree to (beside the tick box)", 4], ["infoTitle", "Page 2 title", 1], ["infoIntro", "Page 2 opening line", 2],
    ["contact", "Contact line (end of page 2)", 2], ["footer", "Footer", 2]],
  withdrawal: [["title", "Title", 1], ["intro", "Opening words", 3], ["footer", "Footer", 2]],
};
const rowHtml = (kind, h = "", t = "") => (kind === "info"
  ? `<div class="cf-erow" data-row><input data-h value="${esc(h)}" aria-label="Heading" maxlength="200"><textarea data-t rows="3" aria-label="Text" maxlength="2000">${esc(t)}</textarea><button type="button" class="btn btn-ghost q-small" data-remove>Remove</button></div>`
  : `<div class="cf-erow cf-erow-1" data-row><textarea data-t rows="3" aria-label="Paragraph" maxlength="2000">${esc(h)}</textarea><button type="button" class="btn btn-ghost q-small" data-remove>Remove</button></div>`);

function wordingEditorHtml(id) {
  const f = worded(id), wd = !!f.withdrawal;
  const versions = Object.values(PUBLISHED[id] || {}).sort((a, b) => b.version - a.version);
  const area = ([k, label, rows]) => `<div class="field"><label for="we_${k}">${esc(label)}</label><textarea id="we_${k}" data-w="${k}" rows="${rows}" maxlength="2000">${esc(f[k] || "")}</textarea></div>`;
  const rows = wd ? (f.next || []).map((p) => [p]) : (f.info || []);
  return `
    <div class="field"><label for="we_form">Form</label><select id="we_form">${ALL_FORMS.map((x) => `<option value="${esc(x.id)}"${x.id === id ? " selected" : ""}>${esc(x.short)}</option>`).join("")}</select></div>
    <p class="field-hint">In use now: version ${f.version}${versions[0] ? `, published ${esc(fmtDay(String(versions[0].publishedAt).slice(0, 10)))} by ${esc(versions[0].publishedBy)}` : ", the wording built into the portal"}. Publishing makes a new version: forms filled in from then on use it, and forms already signed keep the words they were signed on. The boxes people fill in, the four uses and how long consent lasts stay as they are.</p>
    <form class="cf-editor" data-wording="${esc(id)}">
      ${WORDING_FIELDS[wd ? "withdrawal" : "consent"].map(area).join("")}
      <fieldset class="cf-fieldset"><legend>The uses</legend>${f.uses.map((u) => `<div class="cf-row">
        <div class="field" style="flex:1 1 12rem"><label for="we_u_${u.key}">Use</label><input id="we_u_${u.key}" data-use="${u.key}" data-part="label" value="${esc(u.label)}" maxlength="120"></div>
        ${wd ? "" : `<div class="field" style="flex:2 1 16rem"><label for="we_d_${u.key}">What it means</label><input id="we_d_${u.key}" data-use="${u.key}" data-part="detail" value="${esc(u.detail)}" maxlength="300"></div>`}</div>`).join("")}</fieldset>
      <fieldset class="cf-fieldset" data-rows="${wd ? "next" : "info"}"><legend>${wd ? "D · What happens next: one paragraph each" : "Page 2: a heading and its text, one row each"}</legend>
        <div data-row-list>${rows.map(([h, t]) => rowHtml(wd ? "next" : "info", h, t)).join("")}</div>
        <button type="button" class="btn btn-outline q-small" data-add>Add a row</button></fieldset>
      <div class="consent-actions"><button type="button" class="btn btn-outline" data-preview>Preview</button><button type="submit" class="btn btn-primary">Publish as version ${f.version + 1}</button></div>
    </form>
    <div class="cf-preview" data-preview-host inert></div>
    <h4 class="consent-mine-sub">Versions</h4>
    <ul class="consent-mine-list">${versions.map((v) => `<li><b>Version ${v.version}</b><span class="field-hint">Published ${esc(fmtDay(String(v.publishedAt).slice(0, 10)))} by ${esc(v.publishedBy)}</span></li>`).join("")}
      <li><b>Version 1</b><span class="field-hint">The wording built into the portal</span></li></ul>`;
}
/** The words as edited, ready to publish. */
function readEditor(form, id) {
  const content = {};
  form.querySelectorAll("[data-w]").forEach((t) => { content[t.dataset.w] = t.value; });
  content.uses = FORM_BY_ID[id].uses.map((u) => ({
    key: u.key,
    label: form.querySelector(`[data-use="${u.key}"][data-part="label"]`)?.value || "",
    detail: form.querySelector(`[data-use="${u.key}"][data-part="detail"]`)?.value || "",
  }));
  const rows = [...form.querySelectorAll("[data-row-list] [data-row]")];
  if (FORM_BY_ID[id].withdrawal) content.next = rows.map((r) => r.querySelector("[data-t]").value);
  else content.info = rows.map((r) => [r.querySelector("[data-h]").value, r.querySelector("[data-t]").value]);
  return content;
}

/* ------------------------------------------------------------ forms the Education Team designs */

const FIELD_KINDS = [["text", "Short answer"], ["longtext", "Long answer"], ["date", "Date"], ["phone", "Phone"], ["number", "Number"],
  ["choice", "Choose one"], ["checks", "Tick any"], ["table", "Table"], ["paragraph", "Words to read"], ["school", "School or place"]];
const STAFF_KINDS = [["text", "Short answer"], ["longtext", "Long answer"], ["date", "Date"], ["choice", "Choose one"]];
const DESIGN_STATUS = { draft: "Draft", published: "In use", archived: "Archived" };
/** A label as on paper: ending in a colon, unless it is a question. */
const colon = (t) => (/[:?]$/.test(t) ? t : `${t}:`);

/** The published forms (GET /custom-forms), ready for the form chooser: the latest version of each. */
async function loadCustomForms() {
  try {
    const { forms } = await apiGet("/custom-forms");
    return (forms || []).filter((f) => f.status === "published" && f.versions.length).map((f) => customView(f, f.versions[f.versions.length - 1]));
  } catch {
    return [];
  }
}
/** A designed form, in one version, as the pages draw it. */
function customView(form, ver) {
  const d = ver.definition;
  return { ...d, id: `custom:${form.id}`, formId: form.id, version: ver.version, custom: true, short: d.title, footer: d.footer || SHARED.footer, formNo: d.formNo || "" };
}
/** A design still being drawn up, made safe to preview. */
function draftView(def) {
  const sections = (def.sections || []).map((s) => ({
    title: s.title || "…",
    fields: (s.fields || []).map((x) => ({ ...x, label: x.label || "…", options: x.options?.length ? x.options : ["…", "…"], columns: x.columns?.length ? x.columns : ["…"], rows: x.rows || 3 })),
  }));
  return { ...def, sections, title: def.title || "Untitled form", short: def.title || "Untitled form", footer: def.footer || SHARED.footer, formNo: def.formNo || "",
    page2: def.page2 && { ...def.page2, rows: def.page2.rows || [] } };
}

function customFieldHtml(f, { schools = [] } = {}) {
  const id = `cx_${f.id}`, label = `<label for="${id}">${esc(colon(f.label))}</label>`;
  switch (f.type) {
    case "paragraph": return `<p class="cf-next">${esc(f.label)}</p>`;
    case "longtext": return line(label, `<textarea id="${id}" data-field="${f.id}" rows="3" maxlength="4000"></textarea>`);
    case "choice":
    case "checks":
      return `<div class="cf-choices" data-field="${f.id}" role="${f.type === "choice" ? "radiogroup" : "group"}" aria-label="${esc(f.label)}"><span>${esc(colon(f.label))}</span>${f.options.map((o) => choice(id, o, o, f.type === "choice" ? "radio" : "checkbox")).join("")}</div>`;
    case "table":
      return `<div class="cf-tablewrap" data-field="${f.id}"><p class="cf-table-label">${esc(f.label)}</p><table class="cf-kids cf-grid"><thead><tr>${f.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
        <tbody>${Array.from({ length: f.rows }, (_, r) => `<tr>${f.columns.map((c) => `<td data-label="${esc(c)}"><input aria-label="${esc(`${c}, row ${r + 1}`)}" maxlength="300"></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    case "school":
      return `<div data-field="${f.id}">${line(label, `<select id="${id}" data-school><option value="">Another place (write it below)</option>${schools.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.code)})</option>`).join("")}</select>`)}
        <div data-cx-place>${line(`<label for="${id}_place">Place:</label>`, `<input id="${id}_place" maxlength="200">`)}</div></div>`;
    default: {
      const type = { date: "date", phone: "tel", number: "number" }[f.type] || "text";
      return line(label, `<input id="${id}" data-field="${f.id}" type="${type}"${f.type === "phone" ? ' inputmode="tel" maxlength="30"' : ' maxlength="500"'}>`);
    }
  }
}
function customAnswerHtml(f, a, sub) {
  const lbl = `<span>${esc(colon(f.label))}</span>`;
  switch (f.type) {
    case "paragraph": return `<p class="cf-next">${esc(f.label)}</p>`;
    case "choice": return `<div class="cf-choices"><span>${esc(colon(f.label))}</span>${f.options.map((o) => ticked(a === o, o)).join("")}</div>`;
    case "checks": return `<div class="cf-choices"><span>${esc(colon(f.label))}</span>${f.options.map((o) => ticked((a || []).includes(o), o)).join("")}</div>`;
    case "table":
      return `<div class="cf-tablewrap"><p class="cf-table-label">${esc(f.label)}</p><table class="cf-kids cf-grid"><thead><tr>${f.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
        <tbody>${Array.from({ length: Math.max(f.rows, (a || []).length) }, (_, r) => `<tr>${f.columns.map((c, i) => `<td>${esc((a || [])[r]?.[i] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    case "school": return line(lbl, said(`${sub.place}${sub.county ? ` · ${sub.county} County` : ""}`));
    case "date": return line(lbl, said(fmtDay(a)));
    default: return line(lbl, said(a));
  }
}
/** Page 1 of a designed form: its sections, then the parts it has. */
function customSheet(f, { field, agreeHtml, signatureHtml, staffHtml }) {
  const n = f.sections.length;
  return sheet(f, `<h2 class="cf-title">${esc(f.title)}</h2>
    ${f.instructions ? `<p class="cf-sub">${esc(f.instructions)}</p>` : ""}
    ${f.intro ? `<p class="cf-intro">${esc(f.intro)}</p>` : ""}
    ${f.sections.map((s, i) => heading(i + 1, s.title) + s.fields.map(field).join("")).join("")}
    ${f.agree ? heading(n + 1, f.signature ? "Tick the box and sign" : "Tick the box") + agreeHtml : f.signature ? heading(n + 1, "Signature") : ""}
    ${f.signature ? signatureHtml : ""}
    ${f.staff?.length ? `<div class="cf-box cf-staff"><b class="cf-staff-title">For HPF staff</b>${staffHtml}</div>` : ""}`, "page 1");
}
function customPage2(f) {
  if (!f.page2) return "";
  return sheet(f, `<h2 class="cf-title cf-title-2">${esc(f.page2.title)}</h2>${f.page2.intro ? `<p class="cf-sub">${esc(f.page2.intro)}</p>` : ""}
    <table class="cf-info"><tbody>${f.page2.rows.map(([h, t]) => `<tr><th scope="row">${esc(h)}</th><td>${esc(t)}</td></tr>`).join("")}</tbody></table>
    ${f.page2.contact ? `<p class="cf-contact"><b>Contact:</b>  ${esc(f.page2.contact)}</p>` : ""}`, "page 2");
}
/** A designed form to fill in (a field officer), or its preview (the designer). */
function customBlankHtml(f, { schools = [] } = {}) {
  return `<form class="cf-form" novalidate>${customSheet(f, {
    field: (x) => customFieldHtml(x, { schools }),
    agreeHtml: `<label class="cf-agree"><input class="sr-only" type="checkbox" id="cx__agree"><span class="cf-tick" aria-hidden="true"></span><span>${esc(f.agree || "")}</span></label>`,
    signatureHtml: `<div class="cf-row cf-signrow"><div class="cf-sig" style="flex:6138 1 0">
        <div class="cf-sig-head"><span>${esc(f.signature?.label || "")}</span><span class="consent-actions"><button type="button" class="btn btn-ghost q-small" data-clear>Clear</button><label class="btn btn-outline q-small" for="cx__thumb">Thumbprint photo</label></span></div>
        <canvas class="cf-pad" width="600" height="200" role="img" aria-label="Signature box: sign with a finger or stylus"></canvas>
        <input id="cx__thumb" data-thumb-input type="file" accept="image/*" capture="environment" hidden><img class="cf-thumb" alt="Thumbprint photo" hidden>
        <p class="cf-hint" data-sign-hint>Sign with a finger or stylus above the line.</p></div>
      ${line(`<label for="cx__signed">Date:</label>`, `<input id="cx__signed" type="date">`, 3500)}</div>`,
    staffHtml: `<p class="cf-hint">The Education Team completes this in the consent archive: ${esc((f.staff || []).map((s) => s.label).join(", "))}.</p>`,
  })}<button type="submit" class="btn btn-primary btn-block cf-save">Save the filled-in form</button></form>${customPage2(f)}`;
}
function wireCustom(root, f, { onSaved }) {
  const form = root.querySelector("form");
  const sig = f.signature ? signaturePad(root) : null;
  const signed = root.querySelector("#cx__signed");
  if (signed) { signed.value = today(); signed.max = today(); }
  root.querySelectorAll("[data-school]").forEach((s) => s.addEventListener("change", () => { s.closest("[data-field]").querySelector("[data-cx-place]").hidden = !!s.value; }));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const answers = {};
    let schoolId = null, place = "";
    for (const x of f.sections.flatMap((s) => s.fields)) {
      const box = form.querySelector(`[data-field="${x.id}"]`);
      if (x.type === "paragraph" || !box) continue;
      if (x.type === "school") {
        schoolId = box.querySelector("select").value || null;
        place = schoolId ? "" : box.querySelector("[data-cx-place] input").value;
        if (x.required && !schoolId && !place.trim()) { toast("Not finished", `Choose the school, or write the place, for “${x.label}”.`, "error"); return; }
        continue;
      }
      if (x.type === "choice") answers[x.id] = box.querySelector("input:checked")?.value || "";
      else if (x.type === "checks") answers[x.id] = [...box.querySelectorAll("input:checked")].map((i) => i.value);
      else if (x.type === "table") answers[x.id] = [...box.querySelectorAll("tbody tr")].map((tr) => [...tr.querySelectorAll("input")].map((i) => i.value));
      else answers[x.id] = box.value;
      const a = answers[x.id];
      if (x.required && !(Array.isArray(a) ? a.flat().some((v) => String(v).trim()) : String(a).trim())) { toast("Not finished", `Fill in “${x.label}”.`, "error"); return; }
    }
    const agreed = !!form.querySelector("#cx__agree")?.checked;
    if (f.agree && !agreed) { toast("The box isn't ticked", "They tick it to agree. If they don't agree, don't save the form.", "error"); return; }
    const signature = sig?.value() || "";
    if (f.signature && !signature) { toast("Not signed yet", "Ask them to sign above the line, or attach a photo of their thumbprint.", "error"); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      await apiSend("POST", `/custom-forms/${encodeURIComponent(f.formId)}/submissions`, {
        version: f.version, answers, schoolId, place, agreed,
        signature: signature || undefined, signatureKind: sig?.kind(), signedOn: signature ? signed.value : undefined,
      });
      toast("Saved", `The filled-in “${f.title}” is in the consent archive.`);
      onSaved?.();
    } catch (err) {
      toast("Not saved", friendlyError(err), "error");
      btn.disabled = false;
    }
  });
}
/** A filled-in designed form, and its staff box (the Education Team completes it). */
function customFilledHtml(f, sub, { canEdit }) {
  const lbl = (x) => `<span>${esc(colon(x.label))}</span>`;
  const value = (x) => (x.type === "date" ? fmtDay(sub.staff?.[x.id]) : sub.staff?.[x.id]);
  const staffField = (x) => {
    const id = `cs_${sub.id}_${x.id}`, v = sub.staff?.[x.id] || "", label = `<label for="${id}">${esc(colon(x.label))}</label>`;
    if (x.type === "longtext") return line(label, `<textarea id="${id}" data-sk="${x.id}" rows="2" maxlength="2000">${esc(v)}</textarea>`);
    if (x.type === "choice") return line(label, `<select id="${id}" data-sk="${x.id}"><option value=""></option>${x.options.map((o) => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`);
    return line(label, `<input id="${id}" data-sk="${x.id}" type="${x.type === "date" ? "date" : "text"}" value="${esc(v)}"${x.type === "date" ? ` max="${today()}"` : ' maxlength="300"'}>`);
  };
  const staffHtml = canEdit
    ? `<form data-cstaff-form data-sid="${esc(sub.id)}">${(f.staff || []).map(staffField).join("")}
        <div class="consent-actions"><button type="submit" class="btn btn-primary q-small">Save the staff box</button>${sub.staffUpdatedAt ? `<span class="cf-hint">Last saved by ${esc(sub.staffUpdatedBy || "")}, ${esc(fmtDay(String(sub.staffUpdatedAt).slice(0, 10)))}</span>` : ""}</div></form>`
    : (f.staff || []).map((x) => line(lbl(x), said(value(x)))).join("");
  const sig = sub.signatureUrl
    ? `<img class="cf-sigimg" src="${esc(sub.signatureUrl)}" alt="Signature" loading="lazy">`
    : `<p class="cf-hint">The signature couldn't be loaded just now.</p>`;
  return customSheet(f, {
    field: (x) => customAnswerHtml(x, sub.answers?.[x.id], sub),
    agreeHtml: `<div class="cf-agree"><span class="cf-tick${sub.agreed ? " is-ticked" : ""}" role="img" aria-label="${sub.agreed ? "Ticked" : "Not ticked"}"></span><span>${esc(f.agree || "")}</span></div>`,
    signatureHtml: `<div class="cf-row cf-signrow"><div class="cf-sig" style="flex:6138 1 0"><div class="cf-sig-head"><span>${esc(f.signature?.label || "")}</span></div>${sig}</div>${line("<span>Date:</span>", said(fmtDay(sub.signedOn)), 3500)}</div>`,
    staffHtml,
  });
}

/* ---- the designer: starters, the editor and the list of designed forms ---- */

const newField = (type, label = "", required = false) => ({
  id: `f${Math.random().toString(36).slice(2, 10)}`, type, label, required,
  ...(type === "choice" || type === "checks" ? { options: ["Yes", "No"] } : {}),
  ...(type === "table" ? { columns: ["Name", "Grade"], rows: 3 } : {}),
});
/** Ways to start: a blank form, one laid out like the consent forms, or a register. */
const STARTERS = {
  blank: () => ({ title: "", formNo: "", instructions: "", intro: "", footer: "", agree: null, signature: null, staff: null, page2: null,
    sections: [{ title: "Your details", fields: [newField("text", "Full name", true), newField("school", "School or place")] }] }),
  consent: () => ({
    title: "Consent form", formNo: "", instructions: "Fill in this page, tick the box and sign. Give this page back to HPF and keep page 2.", intro: "", footer: "",
    sections: [
      { title: "Your details", fields: [newField("text", "Full name", true), newField("text", "Role (e.g. teacher, parent)"), newField("phone", "Phone (optional)"), newField("school", "School, group or place", true)] },
      { title: "Where HPF may use them", fields: [{ ...newField("checks", "They agree to"), options: ["Donor updates", "HPF website and social media", "HPF fundraising", "Newspapers, radio and TV"] }] },
    ],
    agree: "Yes, I agree to HPF using my photos, videos and stories in the ways ticked above. This form was explained to me.",
    signature: { label: "Signature or thumbprint:" },
    staff: [newField("text", "Explained by"), newField("text", "Language used"), newField("date", "Entered in the database on")],
    page2: { title: "Information for you – please keep this page", intro: "What HPF does with this information, and your rights under Kenya’s Data Protection Act, 2019.",
      rows: [["Who we are", ""], ["What we collect", ""], ["Your rights", ""]], contact: SHARED.contact },
  }),
  register: () => ({ title: "Register", formNo: "", instructions: "", intro: "", footer: "", agree: null, signature: null, page2: null,
    sections: [
      { title: "Where and when", fields: [newField("school", "School or place", true), newField("date", "Date", true)] },
      { title: "Who was there", fields: [{ ...newField("table", "People"), columns: ["Name", "Role", "Phone"], rows: 8 }] },
    ],
    staff: [newField("text", "Checked by")] }),
};
function setPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys[keys.length - 1]] = value;
}
function designerHtml(def, fm) {
  const inp = (path, label, value, { rows = 0, kind = "" } = {}) => rows
    ? `<div class="field"><label>${esc(label)}<textarea data-path="${path}"${kind ? ` data-kind="${kind}"` : ""} rows="${rows}">${esc(value ?? "")}</textarea></label></div>`
    : `<div class="field"><label>${esc(label)}<input data-path="${path}" value="${esc(value ?? "")}"></label></div>`;
  const kinds = (list, sel) => list.map(([k, t]) => `<option value="${k}"${k === sel ? " selected" : ""}>${t}</option>`).join("");
  const mover = (act, i, j = "") => `<button type="button" class="btn btn-ghost q-small" data-act="${act}-up" data-i="${i}" data-j="${j}" aria-label="Move up">↑</button><button type="button" class="btn btn-ghost q-small" data-act="${act}-down" data-i="${i}" data-j="${j}" aria-label="Move down">↓</button>`;
  const fieldEditor = (x, p, { staff = false, i = "", j = "" } = {}) => `<div class="cb-field">
      <div class="cb-field-head"><select data-retype="${p}" aria-label="Kind of field">${kinds(staff ? STAFF_KINDS : FIELD_KINDS, x.type)}</select>
        ${staff || x.type === "paragraph" ? "" : `<label class="cb-req"><input type="checkbox" data-path="${p}.required"${x.required ? " checked" : ""}> Must be filled in</label>`}
        <span class="consent-actions">${staff ? "" : mover("field", i, j)}<button type="button" class="btn btn-ghost q-small" data-act="${staff ? "staff-del" : "field-del"}" data-i="${i}" data-j="${j}">Remove</button></span></div>
      ${inp(`${p}.label`, x.type === "paragraph" ? "The words" : "Label", x.label, { rows: x.type === "paragraph" ? 3 : 0 })}
      ${x.type === "choice" || x.type === "checks" ? inp(`${p}.options`, "Options, one per line", (x.options || []).join("\n"), { rows: 3, kind: "lines" }) : ""}
      ${x.type === "table" ? inp(`${p}.columns`, "Columns, one per line", (x.columns || []).join("\n"), { rows: 3, kind: "lines" })
        + `<div class="field"><label>Rows<input type="number" min="1" max="10" data-path="${p}.rows" value="${x.rows || 3}"></label></div>` : ""}
    </div>`;
  const latest = fm?.versions?.[fm.versions.length - 1];
  return `
    <fieldset class="cf-fieldset"><legend>The form</legend>
      ${inp("title", "Title", def.title)}${inp("formNo", "Form number (beside the footer), e.g. Form 4 · 2027", def.formNo)}
      ${inp("instructions", "The line under the title", def.instructions, { rows: 2 })}${inp("intro", "Opening words", def.intro, { rows: 3 })}
      ${inp("footer", "Footer (leave empty for HPF's address)", def.footer)}</fieldset>
    ${(def.sections || []).map((s, i) => `<fieldset class="cf-fieldset cb-section"><legend>Section ${i + 1}</legend>
      ${inp(`sections.${i}.title`, "Heading", s.title)}
      ${(s.fields || []).map((x, j) => fieldEditor(x, `sections.${i}.fields.${j}`, { i, j })).join("")}
      <div class="consent-actions"><select data-newtype="${i}" aria-label="Kind of field to add">${kinds(FIELD_KINDS, "text")}</select>
        <button type="button" class="btn btn-outline q-small" data-act="field-add" data-i="${i}">Add field</button><span class="cb-gap"></span>
        ${mover("section", i)}<button type="button" class="btn btn-ghost q-small" data-act="section-del" data-i="${i}">Remove section</button></div></fieldset>`).join("")}
    <button type="button" class="btn btn-outline" data-act="section-add">Add a section</button>
    <fieldset class="cf-fieldset cb-parts"><legend>Parts</legend>
      <label class="cb-part"><input type="checkbox" data-toggle="agree"${def.agree != null ? " checked" : ""}> Words to agree to, beside a tick box</label>
      ${def.agree != null ? inp("agree", "What they agree to", def.agree, { rows: 3 }) : ""}
      <label class="cb-part"><input type="checkbox" data-toggle="signature"${def.signature ? " checked" : ""}> A signature, drawn on screen or a thumbprint photo</label>
      ${def.signature ? inp("signature.label", "Signature label", def.signature.label) : ""}
      <label class="cb-part"><input type="checkbox" data-toggle="staff"${def.staff ? " checked" : ""}> A “For HPF staff” box, completed by the Education Team</label>
      ${def.staff ? def.staff.map((x, k) => fieldEditor(x, `staff.${k}`, { staff: true, i: k })).join("") + `<button type="button" class="btn btn-outline q-small" data-act="staff-add">Add a staff field</button>` : ""}
      <label class="cb-part"><input type="checkbox" data-toggle="page2"${def.page2 ? " checked" : ""}> A page 2 of information, to read before signing</label>
      ${def.page2 ? inp("page2.title", "Page 2 title", def.page2.title) + inp("page2.intro", "Opening line", def.page2.intro, { rows: 2 })
        + (def.page2.rows || []).map(([h, t], k) => `<div class="cf-erow" data-row><input data-path="page2.rows.${k}.0" value="${esc(h)}" aria-label="Heading"><textarea data-path="page2.rows.${k}.1" rows="2" aria-label="Text">${esc(t)}</textarea><button type="button" class="btn btn-ghost q-small" data-act="p2-del" data-i="${k}">Remove</button></div>`).join("")
        + `<button type="button" class="btn btn-outline q-small" data-act="p2-add">Add a row</button>` + inp("page2.contact", "Contact line", def.page2.contact) : ""}
    </fieldset>
    <div class="consent-actions"><button type="button" class="btn btn-outline" data-act="save">Save draft</button>
      <button type="button" class="btn btn-primary" data-act="publish">Publish as version ${(latest?.version || 0) + 1}</button>
      <span class="cf-hint">${latest ? `Version ${latest.version} is in use. Publishing a new one doesn't change forms already filled in.` : "Field officers see it once it is published."}</span></div>`;
}

async function customFormsPanel(panel, { canEdit, schools = [] }) {
  panel.innerHTML = `<div data-skeleton="list"></div>`;
  let forms = [], subs = [];
  try {
    const [f, s] = await Promise.all([apiGet("/custom-forms"), apiGet("/custom-form-submissions")]);
    forms = f.forms || [];
    subs = s.submissions || [];
  } catch (err) {
    panel.innerHTML = errorState(friendlyError(err), () => customFormsPanel(panel, { canEdit, schools }));
    return;
  }
  panel.innerHTML = "";
  const box = panel.appendChild(document.createElement("div")); // fresh, so its handlers are added once
  const titleOf = (fm) => (fm.versions[fm.versions.length - 1]?.definition || fm.draft || {}).title || "Untitled form";
  const list = () => {
    box.innerHTML = `<p class="field-hint" style="margin-top:0">Forms designed in the same style as the consent forms: the HPF logo, numbered sections, and if a form needs them a tick box to agree, a signature, a “For HPF staff” box and a page 2. Field officers fill in the ones in use, under Surveys &amp; forms → Consent forms.</p>
      ${canEdit ? `<div class="consent-actions cb-new"><b>New form:</b><button type="button" class="btn btn-primary q-small" data-new="blank">Blank</button><button type="button" class="btn btn-outline q-small" data-new="consent">Like a consent form</button><button type="button" class="btn btn-outline q-small" data-new="register">A register</button></div>` : ""}
      ${forms.length ? forms.map((fm) => {
        const n = subs.filter((s) => s.formId === fm.id).length, latest = fm.versions[fm.versions.length - 1];
        return `<div class="cf-formrow"><div><b>${esc(titleOf(fm))}</b> <span class="pill">${DESIGN_STATUS[fm.status] || fm.status}</span>
          <span class="field-hint">${latest ? `Version ${latest.version}, published ${esc(fmtDay(String(latest.publishedAt).slice(0, 10)))} by ${esc(latest.publishedBy)}` : "Not published yet"} · ${n} filled in</span></div>
          <div class="consent-actions"><button type="button" class="btn btn-outline q-small" data-responses="${esc(fm.id)}"${n ? "" : " disabled"}>Filled-in forms</button>
          ${canEdit ? `<button type="button" class="btn btn-outline q-small" data-edit="${esc(fm.id)}">Edit</button><button type="button" class="btn btn-ghost q-small" data-archive="${esc(fm.id)}">${fm.status === "archived" ? "Bring back" : "Archive"}</button>` : ""}</div></div>`;
      }).join("") : emptyState("No forms designed yet", canEdit ? "Start one with New form." : "Forms the Education Team designs appear here.")}`;
  };
  const responses = (id) => {
    const fm = forms.find((x) => x.id === id);
    const mine = subs.filter((s) => s.formId === id);
    box.innerHTML = `<button type="button" class="btn btn-ghost q-small" data-back>← All designed forms</button><h3>${esc(titleOf(fm))}</h3>
      <p class="chart-meta">${mine.length} filled in</p>
      ${mine.map((s) => customRecHtml(customView(fm, fm.versions.find((v) => v.version === s.version) || fm.versions[fm.versions.length - 1]), s, { canEdit })).join("")}`;
  };
  const edit = (fm, starter) => {
    const def = structuredClone(fm?.draft || STARTERS[starter]());
    let formId = fm?.id || null;
    box.innerHTML = `<button type="button" class="btn btn-ghost q-small" data-back>← All designed forms</button>
      <div class="cb-builder"><div class="cb-edit" data-designer></div><div class="cb-preview"><p class="field-hint">Preview: as a field officer sees it.</p><div data-preview inert></div></div></div>`;
    const ed = box.querySelector("[data-designer]"), pv = box.querySelector("[data-preview]");
    const preview = () => { pv.innerHTML = customBlankHtml(draftView(def), { schools }); };
    const draw = () => { ed.innerHTML = designerHtml(def, forms.find((x) => x.id === formId)); preview(); };
    ed.addEventListener("input", (e) => {
      const t = e.target;
      if (!t.dataset.path) return;
      setPath(def, t.dataset.path, t.dataset.kind === "lines" ? t.value.split("\n").map((x) => x.trim()).filter(Boolean)
        : t.type === "checkbox" ? t.checked : t.type === "number" ? Number(t.value) : t.value);
      preview();
    });
    ed.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.retype) {
        const keys = t.dataset.retype.split(".");
        let o = def;
        for (const k of keys) o = o[k];
        o.type = t.value;
        if ((o.type === "choice" || o.type === "checks") && !o.options?.length) o.options = ["Yes", "No"];
        if (o.type === "table" && !o.columns?.length) { o.columns = ["Name", "Grade"]; o.rows = 3; }
        draw();
      }
      if (t.dataset.toggle) {
        const on = t.checked;
        if (t.dataset.toggle === "agree") def.agree = on ? "Yes, I agree to …" : null;
        if (t.dataset.toggle === "signature") def.signature = on ? { label: "Signature or thumbprint:" } : null;
        if (t.dataset.toggle === "staff") def.staff = on ? [newField("text", "Checked by"), newField("date", "Date")] : null;
        if (t.dataset.toggle === "page2") def.page2 = on ? { title: "Information for you – please keep this page", intro: "", rows: [["", ""]], contact: SHARED.contact } : null;
        draw();
      }
    });
    const swap = (arr, a, b) => { if (b < 0 || b >= arr.length) return; [arr[a], arr[b]] = [arr[b], arr[a]]; };
    const save = async (publish) => {
      try {
        const sent = formId
          ? await apiSend("PUT", `/custom-forms/${encodeURIComponent(formId)}`, { definition: def })
          : await apiSend("POST", "/custom-forms", { definition: def });
        formId = sent.form.id;
        let form = sent.form;
        if (publish) form = (await apiSend("POST", `/custom-forms/${encodeURIComponent(formId)}/publish`, { definition: def })).form;
        forms = [...forms.filter((x) => x.id !== form.id), form];
        if (publish) {
          toast(`Version ${form.versions[form.versions.length - 1].version} published`, "Field officers can fill it in now, under Consent forms. Forms already filled in keep their version.");
          list();
        } else {
          toast("Draft saved", "Publish it when it is ready for field officers.");
          draw();
        }
      } catch (err) {
        toast(publish ? "Not published" : "Not saved", friendlyError(err), "error");
      }
    };
    ed.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const i = Number(b.dataset.i), j = Number(b.dataset.j), act = b.dataset.act;
      const S = def.sections;
      if (act === "save") { save(false); return; }
      if (act === "publish") { save(true); return; }
      if (act === "section-add") S.push({ title: "New section", fields: [] });
      if (act === "section-del") S.splice(i, 1);
      if (act === "section-up") swap(S, i, i - 1);
      if (act === "section-down") swap(S, i, i + 1);
      if (act === "field-add") S[i].fields.push(newField(ed.querySelector(`[data-newtype="${i}"]`).value));
      if (act === "field-del") S[i].fields.splice(j, 1);
      if (act === "field-up") swap(S[i].fields, j, j - 1);
      if (act === "field-down") swap(S[i].fields, j, j + 1);
      if (act === "staff-add") def.staff.push(newField("text"));
      if (act === "staff-del") def.staff.splice(i, 1);
      if (act === "p2-add") def.page2.rows.push(["", ""]);
      if (act === "p2-del") def.page2.rows.splice(i, 1);
      draw();
    });
    draw();
  };
  box.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.back != null) list();
    if (t.dataset.new) edit(null, t.dataset.new);
    if (t.dataset.edit) edit(forms.find((x) => x.id === t.dataset.edit));
    if (t.dataset.responses) responses(t.dataset.responses);
    if (t.dataset.archive) {
      const fm = forms.find((x) => x.id === t.dataset.archive);
      const archiving = fm.status !== "archived";
      if (archiving && !(await confirmDialog({ title: `Archive “${titleOf(fm)}”?`, body: "Field officers no longer see it. What was filled in stays here, and you can bring it back.", confirmLabel: "Archive" }))) return;
      try {
        const { form } = await apiSend("POST", `/custom-forms/${encodeURIComponent(fm.id)}/archive`, { archived: archiving });
        forms = forms.map((x) => (x.id === form.id ? form : x));
        list();
      } catch (err) {
        toast("Not changed", friendlyError(err), "error");
      }
    }
  });
  // The staff box on a filled-in form, as the Education Team completes it.
  box.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-cstaff-form]");
    if (!form) return;
    e.preventDefault();
    const staff = Object.fromEntries([...form.querySelectorAll("[data-sk]")].map((i) => [i.dataset.sk, i.value]));
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const { submission } = await apiSend("PATCH", `/custom-form-submissions/${encodeURIComponent(form.dataset.sid)}`, { staff });
      subs = subs.map((s) => (s.id === submission.id ? submission : s));
      responses(submission.formId);
      box.querySelector(`details[data-sid="${CSS.escape(submission.id)}"]`)?.setAttribute("open", "");
      toast("Saved", "The staff box is up to date.");
    } catch (err) {
      toast("Not saved", friendlyError(err), "error");
      btn.disabled = false;
    }
  });
  list();
}
function customRecHtml(f, sub, { canEdit }) {
  const first = f.sections.flatMap((s) => s.fields).find((x) => x.type === "text");
  const who = (first && sub.answers?.[first.id]) || "Filled-in form";
  return `<details class="consent-rec" data-sid="${esc(sub.id)}">
    <summary><b>${esc(who)}</b><span>${esc(sub.place || "")}</span><span>Filled in ${esc(fmtDay(String(sub.enteredAt || "").slice(0, 10)))} by ${esc(sub.submittedBy)}</span><span class="pill">Version ${sub.version}</span></summary>
    ${customFilledHtml(f, sub, { canEdit })}
    <div class="consent-actions"><button type="button" class="btn btn-outline q-small" data-print>Print</button></div>
  </details>`;
}

/* ------------------------------------------------------------ Education Team and M&E: the archive */

function recordHtml(r, { canWithdraw }) {
  const st = statusOf(r);
  const withdrawn = r.withdrawnAt
    ? `<div class="alert alert-warn"><div><b>Withdrawn ${esc(fmtDay(String(r.withdrawnAt).slice(0, 10)))}</b>${esc([r.withdrawnBy ? `recorded by ${r.withdrawnBy}` : "", r.withdrawnNote || ""].filter(Boolean).join(": "))}</div></div>` : "";
  return `<details class="consent-rec" data-id="${esc(r.id)}">
    <summary><b>${esc(whoText(r))}</b><span>${esc(formOf(r).short)}</span><span>${esc(r.role)} · ${esc(r.place)}</span><span>Signed ${esc(fmtDay(r.signedOn))}</span><span class="pill">${esc(STATUS_TEXT[st])}</span></summary>
    ${withdrawn}
    ${(r.usesWithdrawn || []).length && !r.withdrawnAt ? `<div class="alert alert-info"><div><b>Some uses withdrawn</b>${esc(usesText(formOf(r), r.usesWithdrawn))}, by a Form 3 withdrawal.</div></div>` : ""}
    ${filledHtml(r)}
    <div class="consent-actions"><button type="button" class="btn btn-outline q-small" data-print>Print</button>
      ${canWithdraw && !r.withdrawnAt ? `<button type="button" class="btn btn-ghost q-small" data-withdraw>Record a withdrawal</button>` : ""}</div>
  </details>`;
}

export async function renderConsentArchive(el, { canWithdraw = false } = {}) {
  // The Education Team (forms.manage) records withdrawals, completes them and edits the forms' wording.
  const canEdit = canWithdraw;
  el.innerHTML = `<div data-skeleton="list"></div>`;
  let schools = [];
  await Promise.all([loadWording(), apiGet("/schools").then((d) => { schools = d.schools || []; }).catch(() => {})]);
  const tabs = [["signed", "Signed forms"], ["withdrawals", "Withdrawals"], ...(canEdit ? [["record", "Record a withdrawal"], ["wording", "Form wording"]] : []), ["created", "Created forms"]];
  el.innerHTML = "";
  const root = el.appendChild(document.createElement("div")); // a fresh element, so opening the page again doesn't add its handlers twice
  root.innerHTML = `
    <p class="field-hint" style="margin-top:0">Every signed media consent form and withdrawal recorded in the portal, as it was filled in. Field officers fill them in under Surveys &amp; forms → Consent forms.</p>
    <div class="cf-choose" role="tablist" aria-label="Consent forms">${tabs.map(([k, t], i) => `<button type="button" role="tab" class="btn ${i ? "btn-outline" : "btn-primary"}" aria-selected="${i ? "false" : "true"}" data-tab="${k}">${esc(t)}</button>`).join("")}</div>
    <div data-panel="signed">
      <div class="consent-filters">
        <div class="field"><label for="cn_q">Search</label><input id="cn_q" type="search" placeholder="Name, child, school or place…"></div>
        <div class="field"><label for="cn_form">Form</label><select id="cn_form"><option value="">Both forms</option>${CONSENT_FORMS.map((f) => `<option value="${esc(f.id)}">${esc(f.short)}</option>`).join("")}</select></div>
        <div class="field"><label for="cn_show">Show</label><select id="cn_show">
          <option value="current">In force</option><option value="expiring">Expiring within 6 months</option>
          <option value="expired">Expired</option><option value="withdrawn">Withdrawn</option><option value="">All</option></select></div>
      </div>
      <p class="chart-meta" data-meta></p>
      <div data-list><div data-skeleton="list"></div></div>
      ${CONSENT_FORMS.map((f) => `<details class="consent-rec"><summary><b>${esc(f.short)}: page 2</b><span>Information for you, as every signer reads it now</span></summary>${page2Html(worded(f.id))}</details>`).join("")}
    </div>
    <div data-panel="withdrawals" hidden><p class="chart-meta" data-wmeta></p><div data-wlist><div data-skeleton="list"></div></div></div>
    ${canEdit ? `<div data-panel="record" hidden></div><div data-panel="wording" hidden></div>` : ""}
    <div data-panel="created" hidden></div>`;
  const $ = (s) => root.querySelector(s);
  let all = [], withdrawals = [];
  const paint = () => {
    const q = $("#cn_q").value.trim().toLowerCase(), show = $("#cn_show").value, which = $("#cn_form").value;
    const mine = all.filter((r) => !which || r.template === which);
    const counts = { active: 0, expiring: 0, expired: 0, withdrawn: 0 };
    for (const r of mine) counts[statusOf(r)]++;
    $("[data-meta]").textContent = `${mine.length} signed form${mine.length === 1 ? "" : "s"} · ${counts.active + counts.expiring} in force (${counts.expiring} expiring within 6 months) · ${counts.expired} expired · ${counts.withdrawn} withdrawn`;
    const rows = mine.filter((r) => {
      const st = statusOf(r);
      if (show === "current" && !["active", "expiring"].includes(st)) return false;
      if (show && show !== "current" && st !== show) return false;
      return !q || [r.fullName, r.role, r.place, r.county, r.explainedBy, ...(r.children || []).map((k) => k.name)]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
    $("[data-list]").innerHTML = rows.length ? rows.map((r) => recordHtml(r, { canWithdraw })).join("")
      : emptyState(mine.length ? "Nothing matches" : "No signed forms yet", mine.length ? "Try another search, or show all." : "Forms field officers record appear here.");
  };
  const paintWithdrawals = () => {
    const done = withdrawals.filter((w) => w.removalCompletedOn).length;
    $("[data-wmeta]").textContent = `${withdrawals.length} withdrawal${withdrawals.length === 1 ? "" : "s"} · ${done} removal${done === 1 ? "" : "s"} completed · ${withdrawals.length - done} still to finish`;
    $("[data-wlist]").innerHTML = withdrawals.length ? withdrawals.map((w) => withdrawalRecHtml(w, { canEdit })).join("")
      : emptyState("No withdrawals yet", "Form 3 requests recorded by field officers or the Education Team appear here.");
  };
  async function load() {
    try {
      const d = await apiGet("/consents");
      all = d.consents || [];
      withdrawals = d.withdrawals || [];
      paint();
      paintWithdrawals();
    } catch (err) {
      $("[data-list]").innerHTML = errorState(friendlyError(err), load);
    }
  }
  function show(k) {
    for (const b of root.querySelectorAll("[data-tab]")) {
      const on = b.dataset.tab === k;
      b.setAttribute("aria-selected", String(on));
      b.classList.toggle("btn-primary", on);
      b.classList.toggle("btn-outline", !on);
    }
    for (const p of root.querySelectorAll("[data-panel]")) p.hidden = p.dataset.panel !== k;
    if (k === "record") {
      const panel = $('[data-panel="record"]'), f = worded(WITHDRAWAL.id);
      panel.innerHTML = withdrawalFormHtml(f, { user: null, schools, consents: all });
      wireWithdrawal(panel, f, { consents: all, onSaved: async () => { await load(); show("withdrawals"); } });
    }
    if (k === "wording") showWording(CONSENT_FORMS[0].id);
    if (k === "created") customFormsPanel($('[data-panel="created"]'), { canEdit, schools });
  }
  function showWording(id) {
    const panel = $('[data-panel="wording"]');
    panel.innerHTML = wordingEditorHtml(id);
    const form = panel.querySelector("form");
    panel.querySelector("#we_form").addEventListener("change", (e) => showWording(e.target.value));
    form.addEventListener("click", (e) => {
      if (e.target.closest("[data-remove]")) e.target.closest("[data-row]").remove();
      const add = e.target.closest("[data-add]");
      if (add) add.closest("[data-rows]").querySelector("[data-row-list]").insertAdjacentHTML("beforeend", rowHtml(add.closest("[data-rows]").dataset.rows));
      if (e.target.closest("[data-preview]")) {
        const draft = { ...FORM_BY_ID[id], ...readEditor(form, id), version: worded(id).version + 1 };
        panel.querySelector("[data-preview-host]").innerHTML = draft.withdrawal
          ? withdrawalFormHtml(draft, { user: null, schools: [] })
          : blankHtml(draft, { user: null, schools: [] }) + page2Html(draft);
      }
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      try {
        const { version } = await apiSend("POST", `/consents/forms/${encodeURIComponent(id)}`, readEditor(form, id));
        (PUBLISHED[id] ||= {})[version.version] = version;
        toast(`Version ${version.version} published`, "Forms filled in from now on use it. Forms already signed keep the words they were signed on.");
        showWording(id);
      } catch (err) {
        toast("Not published", friendlyError(err), "error");
        btn.disabled = false;
      }
    });
  }
  root.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
  $("#cn_q").addEventListener("input", paint);
  $("#cn_show").addEventListener("change", paint);
  $("#cn_form").addEventListener("change", paint);
  root.addEventListener("click", async (e) => {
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
        body: "HPF stops new uses and removes what it controls within 14 days. The signed form stays in the archive, marked withdrawn. To record the request itself, use Record a withdrawal (Form 3).",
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
  // The staff box on a withdrawal, as the Education Team completes it.
  root.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-staff-form]");
    if (!form) return;
    e.preventDefault();
    const body = Object.fromEntries([...form.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value]));
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const { withdrawal } = await apiSend("PATCH", `/consent-withdrawals/${encodeURIComponent(form.dataset.wid)}`, body);
      withdrawals = withdrawals.map((w) => (w.id === withdrawal.id ? withdrawal : w));
      paintWithdrawals();
      root.querySelector(`details[data-wid="${CSS.escape(withdrawal.id)}"]`)?.setAttribute("open", "");
      toast("Saved", "The staff box is up to date.");
    } catch (err) {
      toast("Not saved", friendlyError(err), "error");
      btn.disabled = false;
    }
  });
  load();
}
