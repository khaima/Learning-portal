/**
 * Forms the Education Team designs — pure, no database (the "Created forms"
 * tab of the consent archive, consent-ui.js; /custom-forms in index.ts).
 *
 * A form is laid out like HPF's consent forms: numbered sections of fields
 * and, if it needs them, words to agree to beside a tick box, a signature, a
 * "For HPF staff" box and a page 2 of information. Field officers fill it
 * in. Each publish is a new version, and a filled-in form keeps the version
 * it was filled in on.
 */
import { readSignature } from "./consent.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

/** What a field can be. A paragraph is words to read; a school field picks one of the officer's schools, or a written place. */
export const FIELD_TYPES = ["text", "longtext", "date", "phone", "number", "choice", "checks", "table", "paragraph", "school"] as const;
/** What the "For HPF staff" box can hold. */
export const STAFF_TYPES = ["text", "longtext", "date", "choice"] as const;
const ANSWERED = new Set(["text", "longtext", "date", "phone", "number", "choice", "checks", "table"]);
const ID_RE = /^[a-z][a-z0-9_]{0,39}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, max: number, each: number) => (Array.isArray(v) ? v : []).map((x) => str(x, each)).filter(Boolean).slice(0, max);

function readField(raw: unknown, ids: Set<string>, staff: boolean): Row | string {
  const f = (raw && typeof raw === "object" ? raw : {}) as Row;
  const type = String(f.type ?? "");
  if (!((staff ? STAFF_TYPES : FIELD_TYPES) as readonly string[]).includes(type)) return "One of the fields is of a kind the designer doesn't know";
  const id = String(f.id ?? "");
  if (!ID_RE.test(id) || ids.has(id)) return "Each field needs its own short name";
  ids.add(id);
  const label = str(f.label, type === "paragraph" ? 2000 : 200);
  if (!label) return type === "paragraph" ? "A paragraph needs its words" : "Every field needs a label";
  const out: Row = { id, type, label, required: !staff && type !== "paragraph" && !!f.required };
  if (type === "choice" || type === "checks") {
    out.options = list(f.options, 12, 120);
    if (out.options.length < 2) return `“${label}” needs at least two options`;
  }
  if (type === "table") {
    out.columns = list(f.columns, 6, 80);
    if (!out.columns.length) return `The table “${label}” needs at least one column`;
    out.rows = Math.min(10, Math.max(1, Math.round(Number(f.rows) || 3)));
  }
  return out;
}

/** A form's design, checked before it is published. */
export function readDefinition(raw: unknown) {
  const b = (raw && typeof raw === "object" ? raw : {}) as Row;
  const title = str(b.title, 200);
  if (!title) return { error: "The form needs a title" };
  const ids = new Set<string>();
  const sections: Row[] = [];
  for (const s of (Array.isArray(b.sections) ? b.sections : []).slice(0, 20)) {
    const heading = str(s?.title, 200);
    if (!heading) return { error: "Every section needs a heading" };
    const fields: Row[] = [];
    for (const f of (Array.isArray(s?.fields) ? s.fields : []).slice(0, 40)) {
      const r = readField(f, ids, false);
      if (typeof r === "string") return { error: r };
      fields.push(r);
    }
    sections.push({ title: heading, fields });
  }
  if (!sections.some((s) => s.fields.some((f: Row) => f.type !== "paragraph"))) return { error: "Add at least one field to fill in" };
  if (sections.reduce((t, s) => t + s.fields.length, 0) > 100) return { error: "A form can have up to 100 fields" };
  if (sections.reduce((t, s) => t + s.fields.filter((f: Row) => f.type === "school").length, 0) > 1) return { error: "A form can ask for the school once" };
  let staff: Row[] | null = null;
  if (b.staff) {
    staff = [];
    for (const f of (Array.isArray(b.staff) ? b.staff : []).slice(0, 12)) {
      const r = readField(f, ids, true);
      if (typeof r === "string") return { error: r };
      staff.push(r);
    }
    if (!staff.length) return { error: "The staff box needs at least one field, or leave it out" };
  }
  const p2 = b.page2 && typeof b.page2 === "object" ? b.page2 as Row : null;
  const page2 = p2
    ? {
      title: str(p2.title, 200) || "Information for you – please keep this page",
      intro: str(p2.intro, 1000),
      rows: (Array.isArray(p2.rows) ? p2.rows : []).map((r: unknown) => (Array.isArray(r) ? [str(r[0], 200), str(r[1], 2000)] : ["", ""]))
        .filter(([h, t]: string[]) => h || t).slice(0, 20),
      contact: str(p2.contact, 500),
    }
    : null;
  if (page2 && !page2.rows.length) return { error: "Page 2 needs at least one row, or leave it out" };
  return {
    definition: {
      title, formNo: str(b.formNo, 60), instructions: str(b.instructions, 1000), intro: str(b.intro, 2000), sections,
      agree: str(b.agree, 2000) || null,
      signature: b.signature ? { label: str(b.signature?.label, 200) || "Signature or thumbprint:" } : null,
      staff, page2, footer: str(b.footer, 300),
    },
  };
}

/** A filled-in form, checked against the version it was filled in on. */
export function readSubmission(def: Row, b: Row, today: string) {
  const given = (b?.answers && typeof b.answers === "object" ? b.answers : {}) as Row;
  const answers: Row = {};
  let school: Row | null = null;
  for (const s of def.sections ?? []) {
    for (const f of s.fields ?? []) {
      if (f.type === "school") school = f;
      if (!ANSWERED.has(f.type)) continue;
      const v = given[f.id];
      let out: unknown = null, empty = true;
      if (f.type === "checks") {
        const picked = (Array.isArray(v) ? v : []).map(String).filter((x: string) => f.options.includes(x));
        out = picked; empty = !picked.length;
      } else if (f.type === "table") {
        const rows = (Array.isArray(v) ? v : []).slice(0, f.rows)
          .map((r: unknown) => f.columns.map((_: string, i: number) => str(Array.isArray(r) ? r[i] : "", 300)))
          .filter((r: string[]) => r.some(Boolean));
        out = rows; empty = !rows.length;
      } else {
        const t = str(v, f.type === "longtext" ? 4000 : 500);
        if (t && f.type === "date" && !DATE_RE.test(t)) return { error: `“${f.label}” must be a date` };
        if (t && f.type === "phone" && !/^\+?[0-9 ()-]{7,30}$/.test(t)) return { error: `“${f.label}” doesn't look like a phone number` };
        if (t && f.type === "number" && !Number.isFinite(Number(t))) return { error: `“${f.label}” must be a number` };
        if (t && f.type === "choice" && !f.options.includes(t)) return { error: `Choose one of the options for “${f.label}”` };
        out = t || null; empty = !t;
      }
      if (f.required && empty) return { error: `Fill in “${f.label}”` };
      answers[f.id] = out;
    }
  }
  const place = school ? str(b?.place, 200) : "";
  if (school?.required && !b?.schoolId && !place) return { error: `Choose the school, or write the place, for “${school.label}”` };
  if (def.agree && b?.agreed !== true) return { error: "They tick the box to agree. If they don't agree, don't save the form." };
  let signature: Row | null = null;
  if (def.signature) {
    const read = readSignature(b?.signature);
    if (!read) return { error: "Ask them to sign above the line, or attach a photo of their thumbprint" };
    if (!(typeof b?.signedOn === "string" && DATE_RE.test(b.signedOn) && b.signedOn <= today)) return { error: "The date they signed must be today or earlier" };
    signature = { ...read, kind: b.signatureKind === "thumbprint" ? "thumbprint" : "drawn" };
  }
  return {
    submission: {
      answers, agreed: !!def.agree, signature, signedOn: signature ? String(b.signedOn) : null,
      asksSchool: !!school, schoolId: school && b?.schoolId ? String(b.schoolId) : null, place,
    },
  };
}

/** The "For HPF staff" box, as the Education Team completes it. */
export function readStaff(def: Row, b: Row, today: string) {
  if (!def.staff?.length) return { error: "This form has no staff box" };
  const staff: Row = {};
  for (const f of def.staff) {
    const t = str(b?.[f.id], f.type === "longtext" ? 2000 : 300);
    if (t && f.type === "date" && (!DATE_RE.test(t) || t > today)) return { error: `“${f.label}” must be today or earlier` };
    if (t && f.type === "choice" && !f.options.includes(t)) return { error: `Choose one of the options for “${f.label}”` };
    staff[f.id] = t || null;
  }
  return { staff };
}
