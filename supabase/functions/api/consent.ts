/**
 * Consent forms — pure, no database (POST /consents; consent-ui.js).
 *
 * A template is a paper consent form as HPF wrote it: the uses HPF asks
 * for (each one the signer may cross out), how long consent lasts, and
 * whether it is a parent's form for their children. A record is one
 * signed form, checked here before anything is saved: who signed, the
 * children it covers (a parent's form: one to three, each with their grade
 * and, for a child of 7 or over, whether they agree), the uses agreed (at
 * least one), the box they ticked, the day they signed (not in the
 * future), the language it was explained in, and the signature — drawn on
 * screen (PNG) or a photo of a thumbprint (JPEG), no bigger than 400 KB.
 */

export const CONSENT_TEMPLATES: Record<string, { title: string; uses: readonly string[]; years: number; children: boolean }> = {
  // Form 1, Media Consent Form – Parents and Guardians (2027): 3 years, or until the child turns 18.
  "media-parents-2027": { title: "Media Consent Form – Parents and Guardians", uses: ["donor_updates", "web_social", "fundraising", "news_media"], years: 3, children: true },
  // Form 2, Media Consent Form – Adults (2027).
  "media-adults-2027": { title: "Media Consent Form – Adults", uses: ["donor_updates", "web_social", "fundraising", "news_media"], years: 5, children: false },
};

/** What HPF staff noted for a child of 7 or over: whether they agree too ("" when not noted). */
export const CHILD_AGREES = ["yes", "no", "under7"] as const;
export const MAX_CHILDREN = 3;

export const MAX_SIGNATURE_BYTES = 400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);

/** The same day some years on; 29 February becomes 28 February when that year has none. */
export function addYears(day: string, years: number) {
  const [y, m, d] = day.split("-").map(Number);
  const out = new Date(Date.UTC(y + years, m - 1, d));
  if (out.getUTCMonth() !== m - 1) out.setUTCDate(0);
  return out.toISOString().slice(0, 10);
}

/** A signature sent as a data URL: its bytes, if they really are a PNG or a JPEG of a sensible size. */
export function readSignature(v: unknown) {
  const m = /^data:image\/(?:png|jpeg);base64,([A-Za-z0-9+/]+=*)$/.exec(String(v ?? ""));
  if (!m) return null;
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
  if (!bytes.length || bytes.length > MAX_SIGNATURE_BYTES) return null;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!png && !jpeg) return null;
  return { bytes, type: png ? "image/png" : "image/jpeg", ext: png ? "png" : "jpg" };
}

/** One adult's form as sent by the field officer's device, checked. `today` is the day in Kenya. */
export function readConsent(b: Record<string, unknown>, today: string) {
  const template = String(b.template ?? "");
  const t = CONSENT_TEMPLATES[template];
  if (!t) return { error: "Choose the consent form" };
  const fullName = text(b.fullName, 200);
  if (fullName.length < 2) return { error: "Write the person's full name" };
  const role = text(b.role, 100);
  if (!role) return { error: t.children ? "Write how they're related to the child, e.g. mother or guardian" : "Write the person's role, e.g. teacher or parent" };
  const phone = text(b.phone, 30) || null;
  if (phone && !/^\+?[0-9 ()-]{7,30}$/.test(phone)) return { error: "The phone number looks wrong, e.g. +254 712 345 678" };
  const place = text(b.place, 200);
  const children = t.children
    ? (Array.isArray(b.children) ? b.children as Record<string, unknown>[] : []).map((k) => ({
      name: text(k?.name, 200), grade: text(k?.grade, 30),
      agrees: (CHILD_AGREES as readonly string[]).includes(String(k?.agrees)) ? String(k?.agrees) : "",
    })).filter((k) => k.name || k.grade)
    : [];
  if (t.children) {
    if (!children.length) return { error: "Write the child's full name" };
    if (children.length > MAX_CHILDREN) return { error: `One form covers up to ${MAX_CHILDREN} children` };
    if (children.some((k) => k.name.length < 2)) return { error: "Write each child's full name" };
  }
  const checkedBy = t.children ? text(b.checkedBy, 120) || null : null;
  const asked = [...new Set((Array.isArray(b.uses) ? b.uses : []).map(String))];
  if (asked.some((u) => !t.uses.includes(u))) return { error: "One of the uses isn't on this form" };
  if (!asked.length) return { error: "Tick at least one use. If they agree to none, don't record a consent." };
  if (b.agreed !== true) return { error: "They tick the box to agree. If they don't agree, don't record a consent." };
  const signedOn = String(b.signedOn ?? "");
  if (!DATE_RE.test(signedOn) || signedOn > today || signedOn < "2020-01-01") return { error: "The date must be today or earlier" };
  const language = text(b.language, 60);
  if (!language) return { error: "Say which language the form was explained in" };
  const kind = b.signatureKind === "thumbprint" ? "thumbprint" as const : "drawn" as const;
  const signature = readSignature(b.signature);
  if (!signature) return { error: kind === "thumbprint" ? "Take the thumbprint photo again: it didn't come through" : "Ask them to sign in the box" };
  return {
    consent: {
      template, fullName, role, phone, place, children, checkedBy,
      uses: t.uses.filter((u) => asked.includes(u)), // in the form's own order
      signedOn, language, expiresOn: addYears(signedOn, t.years),
      signature: { ...signature, kind },
    },
  };
}

/* ------------------------------------------------------------ the forms' wording */

/** Form 3, Media Consent Withdrawal Form (2027). */
export const WITHDRAWAL_TEMPLATE = "media-withdrawal-2027";
/** The uses every form asks about; their wording can change, never which they are. */
export const USE_KEYS = ["donor_updates", "web_social", "fundraising", "news_media"] as const;
const TEXT_FIELDS = ["forWhom", "instructions", "intro", "agree", "infoTitle", "infoIntro", "contact", "footer"] as const;
const word = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The wording an Education Team member publishes for a form: words only. The
    fields people fill in, which uses a form asks about and how long consent
    lasts stay as the form is built. */
export function readWording(template: string, raw: unknown) {
  const consent = template in CONSENT_TEMPLATES;
  if (!consent && template !== WITHDRAWAL_TEMPLATE) return { error: "That isn't one of HPF's consent forms" };
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = word(b.title, 200);
  if (!title) return { error: "The form needs a title" };
  const content: Record<string, unknown> = { title };
  for (const k of TEXT_FIELDS) content[k] = word(b[k], 2000);
  if (!content.intro) return { error: "The form needs its opening words" };
  if (consent && !content.agree) return { error: "The form needs the words people agree to" };
  const given = (Array.isArray(b.uses) ? b.uses : []) as Record<string, unknown>[];
  const uses = USE_KEYS.map((key) => {
    const u = given.find((x) => x?.key === key) ?? {};
    return { key, label: word(u.label, 120), detail: word(u.detail, 300) };
  });
  if (uses.some((u) => !u.label)) return { error: "Every use needs a name" };
  content.uses = uses;
  const rows = (Array.isArray(b.info) ? b.info : []) as unknown[];
  content.info = rows.map((r) => (Array.isArray(r) ? [word(r[0], 200), word(r[1], 2000)] : ["", ""]))
    .filter(([h, x]) => h || x).slice(0, 20);
  content.next = ((Array.isArray(b.next) ? b.next : []) as unknown[]).map((x) => word(x, 2000)).filter(Boolean).slice(0, 10);
  return { content };
}

/* ------------------------------------------------------------ Form 3: withdrawals */

export const REQUESTER_KINDS = ["parent", "guardian", "self"] as const;
export const CHANNELS = ["in_person", "phone", "writing"] as const;
const isDay = (v: unknown, today: string) => typeof v === "string" && DATE_RE.test(v) && v <= today && v >= "2020-01-01";

/** One withdrawal request as filled in, checked. Signed by the person, or —
    for a request made in person or by phone — recorded by the HPF staff
    member saving it. */
export function readWithdrawal(b: Record<string, unknown>, today: string) {
  const requesterName = text(b.requesterName, 200);
  if (requesterName.length < 2) return { error: "Write the full name of the person withdrawing consent" };
  const requesterKind = String(b.requesterKind ?? "");
  if (!(REQUESTER_KINDS as readonly string[]).includes(requesterKind)) return { error: "Tick parent, guardian or the person themselves" };
  const phone = text(b.phone, 30) || null;
  if (phone && !/^\+?[0-9 ()-]{7,30}$/.test(phone)) return { error: "The phone number looks wrong, e.g. +254 712 345 678" };
  if (!isDay(b.receivedOn, today)) return { error: "The date the request was received must be today or earlier" };
  const channel = String(b.channel ?? "");
  if (!(CHANNELS as readonly string[]).includes(channel)) return { error: "Tick how the request was made: in person, by phone or in writing" };
  const subjectName = text(b.subjectName, 200);
  if (subjectName.length < 2) return { error: "Write whose content it is: the child's or adult's full name" };
  const scope = b.scope === "all" ? "all" : "some";
  const asked = [...new Set((Array.isArray(b.uses) ? b.uses : []).map(String))];
  if (asked.some((u) => !(USE_KEYS as readonly string[]).includes(u))) return { error: "One of the uses isn't on the form" };
  if (scope === "some" && !asked.length) return { error: "Tick all uses, or the uses being withdrawn" };
  const signature = b.signature ? readSignature(b.signature) : null;
  if (b.signature && !signature) return { error: "Ask them to sign again: the signature didn't come through" };
  if (signature && !isDay(b.signedOn, today)) return { error: "The date they signed must be today or earlier" };
  if (!signature && channel === "writing") return { error: "A written request needs their signature or thumbprint" };
  return {
    withdrawal: {
      requesterName, requesterKind, phone, receivedOn: String(b.receivedOn), channel, subjectName,
      subjectGrade: text(b.subjectGrade, 60) || null, place: text(b.place, 200), contentMentioned: text(b.contentMentioned, 1000) || null,
      scope, uses: scope === "all" ? [...USE_KEYS] : USE_KEYS.filter((u) => asked.includes(u)),
      consentId: b.consentId ? String(b.consentId) : null,
      signature: signature ? { ...signature, kind: b.signatureKind === "thumbprint" ? "thumbprint" as const : "drawn" as const } : null,
      signedOn: signature ? String(b.signedOn) : null,
    },
  };
}

/** The staff box, as the Education Team completes it: only what was sent changes. */
export function readWithdrawalStaff(b: Record<string, unknown>, today: string) {
  const out: Record<string, string | null> = {};
  const names: Record<string, string> = {
    identityVerifiedBy: "identity_verified_by", contentFound: "content_found", databaseUpdatedBy: "database_updated_by", representative: "representative",
  };
  const days: Record<string, string> = {
    identityVerifiedOn: "identity_verified_on", removalCompletedOn: "removal_completed_on", confirmationSentOn: "confirmation_sent_on",
  };
  for (const [k, col] of Object.entries(names)) if (k in b) out[col] = text(b[k], k === "contentFound" ? 2000 : 120) || null;
  for (const [k, col] of Object.entries(days)) {
    if (!(k in b)) continue;
    if (b[k] && !isDay(b[k], today)) return { error: "Dates must be today or earlier" };
    out[col] = b[k] ? String(b[k]) : null;
  }
  if ("confirmationMethod" in b) {
    const m = String(b.confirmationMethod ?? "");
    if (m && m !== "letter" && m !== "sms") return { error: "Confirmation goes by letter or SMS" };
    out.confirmation_method = m || null;
  }
  if (!Object.keys(out).length) return { error: "Nothing to change" };
  return { changes: out };
}
