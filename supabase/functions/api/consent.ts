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
