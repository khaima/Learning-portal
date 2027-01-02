/* ============================================================
   The M&E Airtable account, read live (GET /me/airtable…;
   airtable-automations-ui.js).

   Read-only: it only ever GETs from Airtable's API — the bases the token
   may see, each base's tables and fields, and a table's records — and
   turns a table into summaries a chart can draw, field by field: counts
   for choices, totals and a spread for numbers, months for dates, how
   full each field is. Linked records are shown by name: the linked
   table's primary field is read for that. Nothing is written back.

   Needs the AIRTABLE_TOKEN secret: an Airtable personal access token with
   the data.records:read and schema.bases:read scopes and access to the
   M&E bases. Without it every route says { configured: false } and the
   page explains how to add one. A programme's indicators (INDICATORS) are
   worked out the same way, as its Airtable monitoring dashboard shows them. Answers are kept for a few minutes, as
   Airtable allows five requests a second per base.
   ============================================================ */

const API = "https://api.airtable.com/v0";
export const BASE_ID = /^app[A-Za-z0-9]{14}$/;
export const TABLE_ID = /^tbl[A-Za-z0-9]{14}$/;
/** At most this many records are read from one table (the summary says when it stopped short). */
export const RECORD_CAP = 3000;
const TTL = 5 * 60_000;

export const airtableToken = () => (Deno.env.get("AIRTABLE_TOKEN") ?? "").trim() || null;

export class AirtableError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

type Fetch = typeof fetch;
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, make: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as T;
  const value = await make();
  cache.set(key, { at: Date.now(), value });
  return value;
}
export const clearAirtableCache = () => cache.clear();

async function get(path: string, token: string, f: Fetch): Promise<any> {
  const res = await f(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (res.ok) return await res.json();
  await res.body?.cancel();
  const said: Record<number, string> = {
    401: "Airtable didn't accept the token: check AIRTABLE_TOKEN.",
    403: "The Airtable token can't read this base: give it access to the base and the data.records:read and schema.bases:read scopes.",
    404: "Airtable has no such base or table, or the token can't see it.",
    429: "Airtable is busy (too many requests): try again in a minute.",
  };
  throw new AirtableError(res.status, said[res.status] ?? `Airtable answered ${res.status}.`);
}

export type BaseInfo = { id: string; name: string; permissionLevel: string };
/** linksTo: for a link field, or a lookup of one, the table whose records its cells name by id. */
export type FieldInfo = { id: string; name: string; type: string; choices?: string[]; linksTo?: string };
export type TableInfo = { id: string; name: string; primaryFieldId: string; fields: FieldInfo[] };

/** Every base the token may see. */
export function listBases(token: string, f: Fetch = fetch): Promise<BaseInfo[]> {
  return cached(`bases:${token.slice(-6)}`, async () => {
    const out: BaseInfo[] = [];
    let offset = "";
    do {
      const d = await get(`/meta/bases${offset ? `?offset=${encodeURIComponent(offset)}` : ""}`, token, f);
      for (const b of d.bases ?? []) out.push({ id: b.id, name: b.name, permissionLevel: b.permissionLevel });
      offset = d.offset ?? "";
    } while (offset);
    return out;
  });
}

/** A base's tables and their fields. */
export function baseSchema(token: string, baseId: string, f: Fetch = fetch): Promise<TableInfo[]> {
  return cached(`schema:${baseId}`, async () => {
    const d = await get(`/meta/bases/${baseId}/tables`, token, f);
    const raw: any[] = d.tables ?? [];
    const fieldById = new Map<string, any>();
    for (const t of raw) for (const x of t.fields ?? []) fieldById.set(x.id, x);
    return raw.map((t: any) => ({
      id: t.id, name: t.name, primaryFieldId: t.primaryFieldId,
      fields: (t.fields ?? []).map((x: any) => {
        const linksTo = linkedTable(x, fieldById);
        return {
          id: x.id, name: x.name, type: x.type,
          ...(Array.isArray(x.options?.choices) ? { choices: x.options.choices.map((c: any) => c.name) } : {}),
          ...(linksTo ? { linksTo } : {}),
        };
      }),
    }));
  });
}

/** The table a link field points at; for a lookup, the table its looked-up link field points at. */
function linkedTable(x: any, fieldById: Map<string, any>, depth = 0): string | undefined {
  if (!x || depth > 3) return undefined;
  if (x.type === "multipleRecordLinks") return x.options?.linkedTableId;
  if (x.type === "multipleLookupValues" || x.type === "lookup") {
    const r = x.options?.result;
    if (r?.type === "multipleRecordLinks" && r.options?.linkedTableId) return r.options.linkedTableId;
    const inner = fieldById.get(x.options?.fieldIdInLinkedTable);
    if (inner) return linkedTable(inner, fieldById, depth + 1);
  }
  return undefined;
}

export type AirtableRecord = { id: string; createdTime: string; fields: Record<string, unknown> };
/** A table's records (fields by id), up to RECORD_CAP. */
export function tableRecords(token: string, baseId: string, tableId: string, f: Fetch = fetch): Promise<{ records: AirtableRecord[]; truncated: boolean }> {
  return cached(`records:${baseId}:${tableId}`, async () => {
    const records: AirtableRecord[] = [];
    let offset = "";
    do {
      const q = new URLSearchParams({ pageSize: "100", returnFieldsByFieldId: "true" });
      if (offset) q.set("offset", offset);
      const d = await get(`/${baseId}/${tableId}?${q}`, token, f);
      records.push(...(d.records ?? []));
      offset = d.offset ?? "";
    } while (offset && records.length < RECORD_CAP);
    return { records: records.slice(0, RECORD_CAP), truncated: !!offset || records.length > RECORD_CAP };
  });
}

/** A table's records by name: each record id and what its primary field says, up to RECORD_CAP. */
export function recordNames(token: string, baseId: string, tableId: string, primaryFieldId: string, f: Fetch = fetch): Promise<Record<string, string>> {
  return cached(`names:${baseId}:${tableId}`, async () => {
    const names: Record<string, string> = {};
    let offset = "", n = 0;
    do {
      const q = new URLSearchParams({ pageSize: "100", returnFieldsByFieldId: "true" });
      q.append("fields[]", primaryFieldId);
      if (offset) q.set("offset", offset);
      const d = await get(`/${baseId}/${tableId}?${q}`, token, f);
      for (const r of d.records ?? []) {
        const name = labels(r.fields?.[primaryFieldId]).join(", ");
        if (name) names[r.id] = name;
        n++;
      }
      offset = d.offset ?? "";
    } while (offset && n < RECORD_CAP);
    return names;
  });
}

const REC = /^rec[A-Za-z0-9]{14}$/;
/** The records with every linked record's id (in link fields and lookups of them) swapped for its name. */
export async function nameLinkedRecords(token: string, baseId: string, table: TableInfo, tables: TableInfo[], records: AirtableRecord[], f: Fetch = fetch, only: (x: FieldInfo) => boolean = () => true): Promise<AirtableRecord[]> {
  const linked = table.fields.filter((x) => x.linksTo && only(x));
  if (!linked.length || !records.length) return records;
  const names: Record<string, Record<string, string>> = {};
  for (const id of new Set(linked.map((x) => x.linksTo!))) {
    const t = tables.find((x) => x.id === id);
    if (!t) continue;
    try { names[id] = await recordNames(token, baseId, id, t.primaryFieldId, f); }
    catch (e) { if (e instanceof AirtableError && e.status === 429) throw e; } // a table it can't name keeps its ids
  }
  const swap = (v: unknown, m: Record<string, string>): unknown =>
    Array.isArray(v) ? v.map((x) => swap(x, m)) : typeof v === "string" && REC.test(v) ? m[v] ?? v : v;
  return records.map((r) => {
    const fields = { ...r.fields };
    for (const x of linked) { const m = names[x.linksTo!]; if (m && x.id in fields) fields[x.id] = swap(fields[x.id], m); }
    return { ...r, fields };
  });
}

/* ---- turning a table into charts ---- */

const CHOICE = new Set(["singleSelect", "multipleSelects", "checkbox", "singleCollaborator", "multipleCollaborators", "createdBy", "lastModifiedBy"]);
const NUMBER = new Set(["number", "currency", "percent", "rating", "duration", "count"]);
const DATE = new Set(["date", "dateTime", "createdTime", "lastModifiedTime"]);
const ITEMS = new Set(["multipleRecordLinks", "multipleAttachments"]);
/** Contact details: how full they are, never their values. */
const PRIVATE = new Set(["email", "phoneNumber"]);
const TEXT_AS_CHOICE = 25; // a text field with this few different values is drawn as choices

/** A cell as words for counting: a choice's name, a person's name, a lookup's values. */
function labels(v: unknown): string[] {
  if (v == null || v === "") return [];
  if (Array.isArray(v)) return v.flatMap(labels);
  if (typeof v === "boolean") return [v ? "Yes" : "No"];
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    const s = o.name ?? o.email ?? (o.specialValue ? String(o.specialValue) : null) ?? o.error;
    return s == null ? [] : [String(s)];
  }
  return [String(v)];
}
const isFilled = (v: unknown) => !(v == null || v === "" || (Array.isArray(v) && !v.length));
const numberOf = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (Array.isArray(v) && v.length === 1) return numberOf(v[0]);
  return null;
};
const dateOf = (v: unknown): string | null => {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 7) : null;
};

function countTop(values: string[], top = 12) {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  const all = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const shown = all.slice(0, top).map(([label, value]) => ({ label, value }));
  const rest = all.slice(top).reduce((t, [, n]) => t + n, 0);
  return { values: shown, other: rest, distinct: all.length };
}

function spread(nums: number[]) {
  const min = Math.min(...nums), max = Math.max(...nums);
  const sum = nums.reduce((t, v) => t + v, 0);
  const bins: { label: string; value: number; from: number; to: number }[] = [];
  if (min === max) bins.push({ label: fmt(min), value: nums.length, from: round(min), to: round(max) });
  else {
    // Round edges: a step of 1, 2, 2.5 or 5 times a power of ten, starting at a multiple of it.
    const want = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(nums.length))));
    const raw = (max - min) / want, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
    const w = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    const start = Math.floor(min / w) * w;
    const k = Math.max(1, Math.ceil((max - start) / w - 1e-9));
    for (let i = 0; i < k; i++) {
      const lo = start + i * w, hi = lo + w;
      bins.push({ label: `${fmt(round(lo))}–${fmt(round(hi))}`, value: nums.filter((v) => (i === k - 1 ? v >= lo && v <= hi : v >= lo && v < hi)).length, from: round(lo), to: round(hi) });
    }
  }
  // The middle value, how many different values, whether they're whole numbers, and — for a
  // short scale of whole numbers (a rating, a count of rooms) — how many records hold each one.
  const sorted = [...nums].sort((a, b) => a - b), mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const each = new Map<number, number>();
  for (const v of nums) each.set(v, (each.get(v) ?? 0) + 1);
  const integer = nums.every(Number.isInteger);
  const exact = integer && each.size <= 12 ? [...each].sort((a, b) => a[0] - b[0]).map(([v, count]) => ({ label: fmt(v), value: count })) : null;
  return { sum: round(sum), average: round(sum / nums.length), median: round(median), min, max, distinct: each.size, integer, exact, bins };
}
const round = (v: number) => Math.round(v * 100) / 100;
const fmt = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en") : String(round(v)));

export type FieldSummary = {
  id: string; name: string; type: string; filled: number;
  kind: "choice" | "number" | "date" | "items" | "text" | "private";
  choices?: ReturnType<typeof countTop>;
  number?: ReturnType<typeof spread>;
  months?: { label: string; value: number }[];
  items?: { total: number; average: number };
  distinct?: number;
  /** For a choice: the field's own order of its options (Airtable's), and whether a record can hold several. */
  order?: string[];
  multi?: boolean;
  /** For a choice, with every country shown: each value's records in Kenya and in Nepal. */
  split?: { label: string; Kenya: number; Nepal: number }[];
};

/** One field, from its type and, for formulas, rollups and lookups, from what its cells hold. */
export function summarizeField(field: FieldInfo, cells: unknown[]): FieldSummary {
  const filled = cells.filter(isFilled);
  const base = { id: field.id, name: field.name, type: field.type, filled: filled.length };
  if (PRIVATE.has(field.type)) return { ...base, kind: "private" };
  if (ITEMS.has(field.type)) {
    const total = filled.reduce((t: number, v) => t + (Array.isArray(v) ? v.length : 1), 0);
    return { ...base, kind: "items", items: { total, average: filled.length ? round(total / filled.length) : 0 } };
  }
  const nums = filled.map(numberOf);
  if (NUMBER.has(field.type) || (filled.length && nums.every((n) => n != null) && field.type !== "autoNumber")) {
    const ok = nums.filter((n): n is number => n != null);
    if (ok.length) return { ...base, kind: "number", number: spread(ok) };
  }
  const months = filled.map(dateOf);
  if (DATE.has(field.type) || (filled.length && months.every((m) => m != null))) {
    const m = new Map<string, number>();
    for (const k of months) if (k) m.set(k, (m.get(k) ?? 0) + 1);
    const list = [...m].sort((a, b) => a[0].localeCompare(b[0])).slice(-24).map(([label, value]) => ({ label, value }));
    if (list.length) return { ...base, kind: "date", months: list };
  }
  const words = filled.flatMap(labels);
  const choices = countTop(words);
  if (CHOICE.has(field.type) || (words.length && choices.distinct <= TEXT_AS_CHOICE && choices.distinct < Math.max(2, filled.length))) {
    const multi = field.type === "multipleSelects" || field.type === "multipleCollaborators" || filled.some((v) => Array.isArray(v) && v.length > 1);
    return { ...base, kind: "choice", choices, multi, ...(field.choices?.length ? { order: field.choices } : {}) };
  }
  return { ...base, kind: "text", distinct: choices.distinct };
}

/** A table, field by field, with its first rows to look at. With splitBy (its
    country field), each choice also says how its values fall in Kenya and Nepal. */
export function summarizeTable(table: TableInfo, records: AirtableRecord[], truncated = false, { splitBy = null as FieldInfo | null } = {}) {
  const fields = table.fields.map((f) => summarizeField(f, records.map((r) => r.fields[f.id])));
  if (splitBy) {
    const where = records.map((r) => countriesOf(r.fields[splitBy.id]));
    for (const f of fields) {
      if (f.kind !== "choice" || f.id === splitBy.id || !f.choices) continue;
      f.split = f.choices.values.map(({ label }) => {
        const row = { label, Kenya: 0, Nepal: 0 };
        records.forEach((r, i) => {
          if (!labels(r.fields[f.id]).includes(label)) return;
          if (where[i].includes("Kenya")) row.Kenya++;
          if (where[i].includes("Nepal")) row.Nepal++;
        });
        return row;
      });
    }
  }
  const shown = table.fields.filter((f) => !PRIVATE.has(f.type)).slice(0, 7);
  const cell = (v: unknown) => labels(v).join(", ").slice(0, 80);
  const months = new Map<string, number>();
  for (const r of records) { const k = dateOf(r.createdTime); if (k) months.set(k, (months.get(k) ?? 0) + 1); }
  return {
    table: { id: table.id, name: table.name },
    records: records.length, truncated, cap: RECORD_CAP,
    added: [...months].sort((a, b) => a[0].localeCompare(b[0])).slice(-24).map(([label, value]) => ({ label, value })),
    fields,
    preview: { columns: shown.map((f) => f.name), rows: records.slice(0, 20).map((r) => shown.map((f) => cell(r.fields[f.id]))) },
  };
}

/* ---- what every HPF staff member may see of a table (the Staff dashboard) ----
   Totals only. Kept: amounts, dates, and choices made from a set list, plus
   places, terms and subjects however they're written. Never: names, contact
   or identity details, who did or sent something, free text, links, files,
   or any record. A field is left out unless it clearly belongs. */
const STAFF_LIST = new Set(["singleSelect", "multipleSelects", "checkbox"]);
const STAFF_TOPIC = /^(sub-?\s?)?(county|country|region|district|province|municipality|ward|term|year|quarter|month|grade|subject|learning area|programme|program)\b/i;
const STAFF_PERSON = /\b(names?|officers?|enumerators?|trainers?|facilitators?|coach|mentors?|owners?|assign(ed|ee)s?|responsible|contacts?|interviewers?|respondents?|signatures?|next of kin|guardian|(submitted|filled|created|modified|collected|recorded|completed|approved|reviewed|verified|visited|conducted|observed|done) by|person|donors?)\b/i;
const STAFF_IDENTITY = /\b(id|ids|phone|mobile|tel|telephone|whatsapp|e-?mail|address|gps|latitude|longitude|passport|birth|dob|account|m-?pesa|salary|comments?|notes?)\b/i;
/** A list or topic named for one person ("Head teacher", "Programme manager"): its values are people. */
const STAFF_ROLE = /\b(teacher|learner|student|pupil|leader|manager|staff|supervisor|coordinator|director|champion|head|principal|member|participant)\s*$/i;
/** May HPF staff outside M&E see this field's totals? */
export function staffMaySee(f: FieldInfo): boolean {
  const name = f.name.replace(/_+/g, " ");
  if (PRIVATE.has(f.type) || f.type === "multipleAttachments" || /Collaborators?$|^(createdBy|lastModifiedBy)$/.test(f.type)) return false;
  if (STAFF_IDENTITY.test(name) || STAFF_PERSON.test(name)) return false;
  if (STAFF_ROLE.test(name) && f.type !== "checkbox" && !NUMBER.has(f.type)) return false;
  return STAFF_LIST.has(f.type) || NUMBER.has(f.type) || f.type === "date" || f.type === "dateTime" || STAFF_TOPIC.test(name.trim());
}
/** Forms kept to M&E's own page: the feedback and complaints log and its follow-up (FRM). With so few
    records, even totals could say who a complaint is about (2 January 2027). */
export const STAFF_HIDDEN = /^\W*FRM(?![a-z])/i;
/** A table for the Staff dashboard: only the fields above, as totals, with no record shown. */
export function staffTable(table: TableInfo, records: AirtableRecord[], truncated: boolean, country: string | null) {
  const picked = filterRecords(table, records, { country });
  const open: TableInfo = { ...table, fields: table.fields.filter(staffMaySee) };
  const { preview: _rows, fields, ...rest } = summarizeTable(open, picked.records, truncated, { splitBy: picked.country.picked ? null : picked.countryField });
  // An amount given by one or two records would be those records' own figure.
  const shown = fields.filter((f) => f.kind === "choice" || f.kind === "date" || (f.kind === "number" && f.filled >= 3));
  return { ...rest, fields: shown, country: picked.country };
}

/** How a base is built: its tables, how many fields each has, and the kinds of field. */
export function describeTables(tables: TableInfo[]) {
  const types = new Map<string, number>();
  for (const t of tables) for (const f of t.fields) types.set(f.type, (types.get(f.type) ?? 0) + 1);
  return {
    tables: tables.map((t) => ({ id: t.id, name: t.name, fields: t.fields.length })),
    fieldTypes: [...types].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
  };
}

/* ---- countries ---- */

export const COUNTRIES = ["Kenya", "Nepal"] as const;
export type Country = typeof COUNTRIES[number];
const KE = /\b(kenya|ke)\b/i, NP = /\b(nepal|np)\b/i;
/** The countries a cell names: "Kenya", "KE", "KE + NP", "KE; NP" … (Denmark and the rest: none). */
export function countriesOf(v: unknown): Country[] {
  const out = new Set<Country>();
  for (const s of labels(v)) { if (KE.test(s)) out.add("Kenya"); if (NP.test(s)) out.add("Nepal"); }
  return COUNTRIES.filter((c) => out.has(c));
}
const COUNTRY_FIELD = /countr/i, NOT_COUNTRY = /zzzz|billing|invoice|check/i;
export const isCountryCandidate = (f: FieldInfo) => COUNTRY_FIELD.test(f.name) && !NOT_COUNTRY.test(f.name);
/** A table's country field: of those named for a country (not archived, billing or a check),
    the one that places the most records in Kenya or Nepal; the shorter name on a tie. */
export function countryField(table: TableInfo, records: AirtableRecord[]): FieldInfo | null {
  let best: FieldInfo | null = null, bestN = 0;
  for (const f of table.fields) {
    if (!isCountryCandidate(f)) continue;
    const n = records.filter((r) => countriesOf(r.fields[f.id]).length).length;
    if (n > bestN || (n && n === bestN && best && f.name.length < best.name.length)) { best = f; bestN = n; }
  }
  return best;
}

export type TableFilter = { country?: string | null; field?: string | null; value?: string | null };
/** The records in one country (when the table has a country field) and, picked on a chart,
    with one value in one field — and how many records each country has. */
export function filterRecords(table: TableInfo, records: AirtableRecord[], filter: TableFilter = {}) {
  const cf = countryField(table, records);
  const counts = { Kenya: 0, Nepal: 0, neither: 0 };
  if (cf) for (const r of records) {
    const c = countriesOf(r.fields[cf.id]);
    if (c.includes("Kenya")) counts.Kenya++;
    if (c.includes("Nepal")) counts.Nepal++;
    if (!c.length) counts.neither++;
  }
  const country = COUNTRIES.find((c) => c === filter.country) ?? null;
  let out = records;
  if (country && cf) out = out.filter((r) => countriesOf(r.fields[cf.id]).includes(country));
  const df = filter.field ? table.fields.find((f) => f.id === filter.field) : null;
  const value = df && filter.value != null ? String(filter.value) : null;
  if (df && value != null) out = out.filter((r) => labels(r.fields[df.id]).includes(value));
  return {
    records: out, countryField: cf,
    country: { picked: country, field: cf ? { id: cf.id, name: cf.name } : null, counts, of: records.length },
    drill: df && value != null ? { id: df.id, name: df.name, value } : null,
  };
}

/* ---- projects: the programmes, and where their tables live ---- */

const B0 = "appKrszB9B9sZ7Kbs", QEP = "appJZZxgNUEbh2Oi9", INF = "appayLMkXO4vCD41y", SDP = "appCxUs50qkzdJX7C";
type ProjectDef = { code: string; name: string; baseId: string; match?: RegExp; skip?: RegExp; groups?: { code: string; name: string; match: RegExp }[] };
/** The programmes (Base 0's Programmes table) that have tables in Airtable, in the order shown. */
export const PROJECTS: ProjectDef[] = [
  { code: "QEP", name: "Quality Education Programme", baseId: QEP },
  { code: "INF", name: "Infrastructure", baseId: INF },
  { code: "MEP", name: "Micro-Enterprise Programme", baseId: B0, match: /MEP/i },
  { code: "SDP", name: "Skills Development Programme", baseId: SDP, groups: [{ code: "SDC", name: "Coffee", match: /^SDC/i }, { code: "SDI", name: "IT Academy", match: /^SDI/i }] },
  { code: "REG", name: "Shared registries", baseId: B0, skip: /MEP/i },
];
/** Tables kept for the record: "(zzzz)" or "_OLD" in the name. */
export const ARCHIVED = /zzzz|_OLD\b/i;

type Kpi = { project: string; table: RegExp; label: string; noun: string; by?: RegExp; sum?: RegExp; sumLabel?: string; distinct?: RegExp; distinctLabel?: string };
/** Each programme's headline figures: a table's records, counted by country. */
export const KPIS: Kpi[] = [
  { project: "QEP", table: /^D-Teachers log$/i, label: "Teachers", noun: "teachers" },
  { project: "QEP", table: /^L-Teachers Training Participation$/i, label: "Training participations", noun: "participations" },
  { project: "QEP", table: /^Learner Assessment \(School Results\)$/i, label: "School results", noun: "results" },
  { project: "QEP", table: /^L-Classroom Observation$/i, label: "Classroom observations", noun: "observations" },
  { project: "INF", table: /^Infra Projects$/i, label: "Infrastructure projects", noun: "projects" },
  { project: "INF", table: /^L_Infrastructure Pipeline$/i, label: "Pipeline lines", noun: "lines", by: /^Project Status$/i, sum: /^Total Donation$/i, sumLabel: "Total Donation, summed over lines" },
  { project: "MEP", table: /^MEP_Schools_Donors$/i, label: "MEP schools", noun: "schools", distinct: /^Donor$/i, distinctLabel: "Donors" },
  { project: "SDP", table: /^SDP Activities Register$/i, label: "SDP activities", noun: "activities" },
  { project: "SDP", table: /^SDC_Activities$/i, label: "Coffee activities", noun: "activities" },
  { project: "SDP", table: /^SDI_Activities$/i, label: "IT Academy activities", noun: "activities" },
  { project: "REG", table: /^Schools\b/i, label: "Schools", noun: "schools" },
  { project: "REG", table: /^Staff Registry\b/i, label: "Staff", noun: "staff" },
];

export type Split = { total: number; Kenya: number; Nepal: number };
/** One headline figure from a table's records: counts (and a sum, a distinct count, a
    breakdown) for every record and for each country. */
export function kpiFrom(k: Kpi, table: TableInfo, records: AirtableRecord[]) {
  const cf = countryField(table, records);
  const where = records.map((r) => (cf ? countriesOf(r.fields[cf.id]) : []));
  const split = (keep: (i: number) => boolean, add: (i: number) => number = () => 1): Split => {
    const s = { total: 0, Kenya: 0, Nepal: 0 };
    records.forEach((_, i) => {
      if (!keep(i)) return;
      const v = add(i);
      s.total += v;
      if (where[i].includes("Kenya")) s.Kenya += v;
      if (where[i].includes("Nepal")) s.Nepal += v;
    });
    return { total: round(s.total), Kenya: round(s.Kenya), Nepal: round(s.Nepal) };
  };
  const field = (re?: RegExp) => (re ? table.fields.find((f) => re.test(f.name)) ?? null : null);
  const out: Record<string, unknown> = {
    project: k.project, label: k.label, noun: k.noun, table: { id: table.id, name: table.name },
    hasCountry: !!cf, records: split(() => true),
  };
  const sf = field(k.sum);
  if (sf) out.sum = { label: k.sumLabel ?? sf.name, ...split(() => true, (i) => numberOf(records[i].fields[sf.id]) ?? 0) };
  const df = field(k.distinct);
  if (df) {
    const sets = { total: new Set<string>(), Kenya: new Set<string>(), Nepal: new Set<string>() };
    records.forEach((r, i) => {
      for (const v of labels(r.fields[df.id])) { sets.total.add(v); for (const c of where[i]) sets[c].add(v); }
    });
    out.distinct = { label: k.distinctLabel ?? df.name, total: sets.total.size, Kenya: sets.Kenya.size, Nepal: sets.Nepal.size };
  }
  const bf = field(k.by);
  if (bf) {
    const seen = new Set<string>();
    for (const r of records) for (const v of labels(r.fields[bf.id])) seen.add(v);
    const order = bf.choices?.length ? [...bf.choices.filter((c) => seen.has(c)), ...[...seen].filter((v) => !bf.choices!.includes(v))] : [...seen];
    out.by = { field: bf.name, values: order.map((v) => ({ label: v, ...split((i) => labels(records[i].fields[bf.id]).includes(v)) })) };
  }
  return out;
}

/** The programmes the token can read, each with its tables (archived ones marked, grouped
    within SDP), and any other base the token sees as a programme of its own. */
export function projectsFrom(bases: BaseInfo[], schemas: Record<string, TableInfo[]>) {
  const row = (t: TableInfo, group: string | null = null) => ({ id: t.id, name: t.name, fields: t.fields.length, archived: ARCHIVED.test(t.name), group });
  const out = [];
  for (const p of PROJECTS) {
    const base = bases.find((b) => b.id === p.baseId);
    const tables = schemas[p.baseId];
    if (!base || !tables) continue;
    const mine = tables.filter((t) => (!p.match || p.match.test(t.name)) && !(p.skip && p.skip.test(t.name)));
    if (!mine.length) continue;
    out.push({ code: p.code, name: p.name, baseId: p.baseId, baseName: base.name, tables: mine.map((t) => row(t, p.groups?.find((g) => g.match.test(t.name))?.name ?? null)) });
  }
  for (const b of bases) {
    if (PROJECTS.some((p) => p.baseId === b.id) || !schemas[b.id]) continue;
    out.push({ code: b.name, name: b.name, baseId: b.id, baseName: b.name, tables: schemas[b.id].map((t) => row(t)) });
  }
  return out;
}

/** Every programme with its tables and headline figures. Each base's tables are read one at
    a time (Airtable allows five requests a second per base); a figure whose table can't be
    read is left out. */
export async function overview(token: string, f: Fetch = fetch) {
  const bases = await listBases(token, f);
  const schemas: Record<string, TableInfo[]> = {};
  const unread: BaseInfo[] = []; // bases the token names but can't open: said, not dropped in silence
  for (const b of bases) {
    try { schemas[b.id] = await baseSchema(token, b.id, f); }
    catch (e) { if (e instanceof AirtableError && e.status === 429) throw e; unread.push(b); }
  }
  const projects = projectsFrom(bases, schemas);
  const byBase = new Map<string, typeof projects>();
  for (const p of projects) byBase.set(p.baseId, [...(byBase.get(p.baseId) ?? []), p]);
  const kpis: Record<string, unknown[]> = {};
  await Promise.all([...byBase].map(async ([baseId, ps]) => {
    for (const p of ps) {
      kpis[p.code] = [];
      for (const k of KPIS.filter((k) => k.project === p.code)) {
        const table = schemas[baseId].find((t) => k.table.test(t.name));
        if (!table) continue;
        try {
          const { records } = await tableRecords(token, baseId, table.id, f);
          const named = await nameLinkedRecords(token, baseId, table, schemas[baseId], records, f, isCountryCandidate);
          kpis[p.code].push(kpiFrom(k, table, named));
        } catch (e) { if (e instanceof AirtableError && e.status === 429) throw e; }
      }
    }
  }));
  return { countries: COUNTRIES, unread: unread.map((b) => ({ id: b.id, name: b.name })), projects: projects.map((p) => ({ ...p, kpis: kpis[p.code] ?? [], indicators: INDICATORS.filter((i) => i.project === p.code).length })) };
}

/* ---- indicators: a programme's results framework, section by section ----
   As the programme's own monitoring dashboard in Airtable lays it out (QEP's
   MONITORING DASHBOARD interface): each indicator from the results
   framework, by code, with its definition, its headline figures and its
   charts, all read from one table. */

/** Records whose field holds a value matching `is` (a choice, a lookup's text; spaces either side ignored). */
type Where = { field: RegExp; is: RegExp };
/** A headline figure: the records (counted), the different values of a field (schools), a field
    summed, or the average share (%) a record gives to some percent fields together. */
type IndFigure = { label: string; where?: Where; distinct?: RegExp; sum?: RegExp; average?: RegExp[] };
/** A chart: the records counted by a field's values (split by another field's values), or some
    fields summed or averaged by them. kind is the picture: pie (parts of one whole), bars (ranked),
    columns (values in their own order: grades, terms, months), groups (two or three amounts side
    by side), stack (shares that make 100%). `good` names the parts that count as meeting the mark. */
type IndChart = { title: string; kind: "pie" | "bars" | "columns" | "groups" | "stack"; by: RegExp; where?: Where; split?: RegExp; sum?: RegExp[]; average?: RegExp[]; good?: RegExp; top?: number };
export type Indicator = { project: string; code: string; title: string; definition: string; table: RegExp; noun: string; figures: IndFigure[]; charts: IndChart[] };

const COMPLETED: Where = { field: /^Training status$/i, is: /^completed$/i };
const YES = /^yes$/i;
const LITERACY: Where = { field: /^Learning Area$/i, is: /^(english|kiswahili|nepali|literacy)$/i };
const NUMERACY: Where = { field: /^Learning Area$/i, is: /^(mathematics|maths?|numeracy)$/i };
const LEVELS = [/^L4\. Exceeding$/i, /^L3\. Meeting$/i, /^L2\. Approaching$/i, /^L1\. Below$/i];
const SEL = (country: string, table: RegExp): Indicator => ({
  project: "QEP", code: "OC 012 & 014", title: `Social-emotional learning and home learning, ${country}`, table, noun: "students",
  definition: "Students improving across the five CASEL competencies, and students with the space, materials and parental support to study at home.",
  figures: [
    { label: "Schools taking part in SEL", distinct: /^School ID$/i },
    { label: "Students with improved SEL competencies", where: { field: /^SEL Rating$/i, is: /^improved$/i } },
    { label: "Students with a favourable home learning environment", where: { field: /^Home Learning Rating\s*$/i, is: /^met$/i } },
  ],
  charts: [
    { title: "Students with improved SEL competencies, by gender", kind: "pie", by: /^Gender$/i, where: { field: /^SEL Rating$/i, is: /^improved$/i } },
    { title: "Students with improved SEL competencies, by grade", kind: "columns", by: /^Grade$/i, where: { field: /^SEL Rating$/i, is: /^improved$/i } },
    { title: "Students with a favourable home learning environment, by gender", kind: "pie", by: /^Gender$/i, where: { field: /^Home Learning Rating\s*$/i, is: /^met$/i } },
    { title: "Students with a favourable home learning environment, by grade", kind: "columns", by: /^Grade$/i, where: { field: /^Home Learning Rating\s*$/i, is: /^met$/i } },
  ],
});
/** Each programme's indicators, in the results framework's order. */
export const INDICATORS: Indicator[] = [
  {
    project: "QEP", code: "OUT 007", title: "Teachers training", table: /^L-Teachers Training Participation$/i, noun: "teachers",
    definition: "Teachers who have taken part in any HPF-supported training programme.",
    figures: [
      { label: "Schools taking part in teacher training", distinct: /^School ID$/i },
      { label: "Teachers attending training" },
      { label: "Teachers completing training", where: COMPLETED },
    ],
    charts: [
      { title: "Teachers' training status", kind: "pie", by: /^Training status$/i },
      { title: "Teachers attending training, by gender", kind: "pie", by: /^Gender$/i },
      { title: "Teachers completing training, by gender", kind: "pie", by: /^Gender$/i, where: COMPLETED },
      { title: "Teachers attending training, by quarter", kind: "columns", by: /^Quarter$/i, split: /^Training status$/i },
      { title: "Teachers attending training, by school", kind: "bars", by: /^School ID$/i, top: 10 },
    ],
  },
  {
    project: "QEP", code: "OUT 008", title: "Teacher coaching", table: /^L-Classroom Observation$/i, noun: "observations",
    definition: "Teachers receiving at least one structured classroom coaching or observation session.",
    figures: [
      { label: "Schools receiving coaching", distinct: /^School$/i, where: { field: /^Counts for Monthly Coaching Indicator$/i, is: YES } },
      { label: "Teachers receiving coaching", where: { field: /^Counts for Monthly Coaching Indicator$/i, is: YES } },
    ],
    charts: [
      { title: "Observations that count as coaching", kind: "pie", by: /^Counts for Monthly Coaching Indicator$/i },
      { title: "Coaching and observation visits, by month", kind: "columns", by: /^Month$/i },
    ],
  },
  {
    project: "QEP", code: "OUT 009", title: "Learners participation", table: /^S- Learners Participation$/i, noun: "sessions",
    definition: "Learners taking part in HPF QEP learning activities.",
    figures: [
      { label: "Schools taking part", distinct: /^School ID$/i },
      { label: "Learners taking part", sum: /^Total Learners$/i },
    ],
    charts: [
      { title: "Boys and girls taking part, by grade", kind: "groups", by: /^Grade$/i, sum: [/^Boys$/i, /^Girls$/i] },
      { title: "Learners taking part, by school", kind: "bars", by: /^School ID$/i, sum: [/^Total Learners$/i], top: 10 },
    ],
  },
  {
    project: "QEP", code: "OUT 010", title: "Learners receiving literacy and numeracy lessons", table: /^L-Classroom Observation$/i, noun: "observations",
    definition: "Learners attending at least one structured literacy or numeracy lesson delivered by an HPF-trained teacher.",
    figures: [
      { label: "Schools observed", distinct: /^School$/i },
      { label: "Learners in observed literacy lessons", sum: /^Students Present$/i, where: { field: /^Subject Observed$/i, is: /^(english|kiswahili|nepali)$/i } },
      { label: "Learners in observed numeracy lessons", sum: /^Students Present$/i, where: { field: /^Subject Observed$/i, is: /^(mathematics|maths?)$/i } },
    ],
    charts: [
      { title: "Learners in observed lessons, by subject", kind: "bars", by: /^Subject Observed$/i, sum: [/^Students Present$/i] },
    ],
  },
  {
    project: "QEP", code: "OUT 011", title: "Leaders training", table: /^Leaders Training Participation$/i, noun: "leaders",
    definition: "School leaders (head teachers, BOM and PTA members, senior teachers) taking part in HPF training.",
    figures: [
      { label: "Schools taking part in leadership training", distinct: /^School ID$/i },
      { label: "Leaders taking part in training" },
      { label: "Leaders completing training", where: COMPLETED },
    ],
    charts: [
      { title: "Leaders' training status", kind: "pie", by: /^Training status$/i },
      { title: "Leaders taking part, by role", kind: "pie", by: /^Role$/i },
      { title: "Sessions leaders were trained in", kind: "bars", by: /^Session trained \/ capacity built$/i },
    ],
  },
  {
    project: "QEP", code: "OUT 012", title: "Parents and caregivers training", table: /^L-Parenting Session Details$/i, noun: "sessions",
    definition: "Parents or caregivers taking part in HPF-supported parenting education sessions.",
    figures: [
      { label: "Schools holding parenting sessions", distinct: /^School ID$/i },
      { label: "Parents and caregivers taking part", sum: /^Total Participants$/i },
    ],
    charts: [
      { title: "Fathers and mothers taking part, by county or region", kind: "groups", by: /^County\/Province\/Region/i, sum: [/^Male Parents$/i, /^Female Parents$/i] },
    ],
  },
  {
    project: "QEP", code: "OC 007", title: "Literacy and numeracy delivery", table: /^L-Classroom Observation$/i, noun: "teachers observed",
    definition: "Teachers delivering literacy and numeracy lessons competently and independently, observed with a structured checklist.",
    figures: [
      { label: "Schools observed", distinct: /^School$/i },
      { label: "Teachers delivering literacy and numeracy independently", where: { field: /^Independent Literacy\/Numeracy Delivery Rating$/i, is: /^advanced$/i } },
    ],
    charts: [
      { title: "Teachers' literacy and numeracy delivery rating", kind: "pie", by: /^Independent Literacy\/Numeracy Delivery Rating$/i },
      { title: "Literacy and numeracy delivery, by grade", kind: "columns", by: /^Grade \/ Class$/i, split: /^Independent Literacy\/Numeracy Delivery Rating$/i },
      { title: "Literacy and numeracy delivery, by subject", kind: "bars", by: /^Subject Observed$/i, split: /^Independent Literacy\/Numeracy Delivery Rating$/i },
    ],
  },
  {
    project: "QEP", code: "OC 008", title: "Child-centred pedagogy", table: /^L-Classroom Observation$/i, noun: "teachers observed",
    definition: "Teachers using structured, child-centred teaching during their lessons, whatever the subject.",
    figures: [
      { label: "Schools observed", distinct: /^School$/i },
      { label: "Teachers applying structured, child-centred pedagogy", where: { field: /^Child-Centred Pedagogy Rating$/i, is: /^advanced$/i } },
    ],
    charts: [
      { title: "Teachers' child-centred pedagogy rating", kind: "pie", by: /^Child-Centred Pedagogy Rating$/i },
      { title: "Child-centred pedagogy, by grade", kind: "columns", by: /^Grade \/ Class$/i, split: /^Child-Centred Pedagogy Rating$/i },
      { title: "Child-centred pedagogy, by subject", kind: "bars", by: /^Subject Observed$/i, split: /^Child-Centred Pedagogy Rating$/i },
    ],
  },
  {
    project: "QEP", code: "OC 009 & 010", title: "Literacy and numeracy assessment", table: /^Learner Assessment \(School Results\)$/i, noun: "school results",
    definition: "Learners at grade level in literacy and numeracy: the average share of each school's learners rated L4. Exceeding, as the Airtable dashboard counts it.",
    figures: [
      { label: "Schools taking part", distinct: /^School$/i },
      { label: "Learners at grade level in literacy (L4)", average: [LEVELS[0]], where: LITERACY },
      { label: "Learners at grade level in numeracy (L4)", average: [LEVELS[0]], where: NUMERACY },
    ],
    charts: [
      { title: "Literacy levels, term by term", kind: "stack", by: /^Term$/i, average: LEVELS, where: LITERACY, good: /exceeding/i },
      { title: "Numeracy levels, term by term", kind: "stack", by: /^Term$/i, average: LEVELS, where: NUMERACY, good: /exceeding/i },
    ],
  },
  {
    project: "QEP", code: "OC 011", title: "Learner digital skills", table: /^Learner Assessment-Digital Skills$/i, noun: "learners",
    definition: "Learners meeting the minimum level of basic digital skills.",
    figures: [
      { label: "Schools assessing digital skills", distinct: /^School ID$/i },
      { label: "Learners assessed" },
      { label: "Learners showing basic digital skills", where: { field: /^Digital Skills Competence Level$/i, is: /^(?!not\b)/i } },
    ],
    charts: [
      { title: "Learners' digital skills level", kind: "pie", by: /^Digital Skills Competence Level$/i },
    ],
  },
  SEL("Nepal", /^L-CASEL \(Nepal\)$/i),
  SEL("Kenya", /^L-SEL \(Kenya\)$/i),
  {
    project: "QEP", code: "OC 013", title: "Leadership and school management practices", table: /^L- Leaders Governance and School Management$/i, noun: "schools observed",
    definition: "Leaders at HPF-supported schools showing the target leadership and school management practices.",
    figures: [
      { label: "Schools observed", distinct: /^School ID$/i },
      { label: "Leaders showing the target practices", where: { field: /^Target leadership and school management practices demonstrated$/i, is: /^demonstrated$/i } },
    ],
    charts: [
      { title: "Target leadership practices shown", kind: "pie", by: /^Target leadership and school management practices demonstrated$/i },
      { title: "Target leadership practices, by county or district", kind: "bars", by: /^District\/County$/i, split: /^Target leadership and school management practices demonstrated$/i },
    ],
  },
];

const tidy = (s: string) => s.trim();
/** One indicator worked out from its table's records (already narrowed to a country). */
export function indicatorFrom(ind: Indicator, table: TableInfo, records: AirtableRecord[]) {
  const field = (re?: RegExp) => (re ? table.fields.find((f) => re.test(f.name)) ?? null : null);
  const keep = (w?: Where) => {
    if (!w) return () => true;
    const f = field(w.field);
    return (r: AirtableRecord) => !!f && labels(r.fields[f.id]).some((v) => w.is.test(tidy(v)));
  };
  const pctOf = (f: FieldInfo, v: number) => (f.type === "percent" ? v * 100 : v);
  const missing: string[] = [];
  const figures = ind.figures.map((g) => {
    const rows = records.filter(keep(g.where));
    if (g.where && !field(g.where.field)) missing.push(String(g.where.field));
    if (g.distinct) {
      const f = field(g.distinct);
      if (!f) { missing.push(String(g.distinct)); return { label: g.label, value: null, kind: "distinct" }; }
      return { label: g.label, value: new Set(rows.flatMap((r) => labels(r.fields[f.id]).map(tidy))).size, kind: "distinct" };
    }
    if (g.sum) {
      const f = field(g.sum);
      if (!f) { missing.push(String(g.sum)); return { label: g.label, value: null, kind: "sum" }; }
      return { label: g.label, value: round(rows.reduce((t, r) => t + (numberOf(r.fields[f.id]) ?? 0), 0)), kind: "sum", of: rows.length };
    }
    if (g.average) {
      const fs = g.average.map(field).filter((f): f is FieldInfo => !!f);
      const each = rows.map((r) => fs.reduce((t, f) => t + pctOf(f, numberOf(r.fields[f.id]) ?? 0), 0)).filter((v) => Number.isFinite(v));
      return { label: g.label, value: each.length ? round(each.reduce((t, v) => t + v, 0) / each.length) : null, kind: "average", unit: "%", of: each.length };
    }
    return { label: g.label, value: rows.length, kind: "count", of: records.length, where: !!g.where };
  });
  const order = (f: FieldInfo, seen: string[]) => (f.choices?.length
    ? [...f.choices.map(tidy).filter((c) => seen.includes(c)), ...seen.filter((v) => !f.choices!.map(tidy).includes(v))] : seen);
  const valuesOf = (f: FieldInfo, rows: AirtableRecord[]) => {
    const seen: string[] = [];
    for (const r of rows) for (const v of labels(r.fields[f.id]).map(tidy)) if (v && !seen.includes(v)) seen.push(v);
    return order(f, seen);
  };
  const charts = ind.charts.map((ch) => {
    const rows = records.filter(keep(ch.where));
    const bf = field(ch.by);
    if (!bf) { missing.push(String(ch.by)); return null; }
    const keys = valuesOf(bf, rows);
    const has = (r: AirtableRecord, v: string) => labels(r.fields[bf.id]).map(tidy).includes(v);
    let series: string[], value: (v: string) => (number | null)[];
    const sf = field(ch.split);
    if (sf) {
      series = valuesOf(sf, rows);
      value = (v) => series.map((s) => rows.filter((r) => has(r, v) && labels(r.fields[sf.id]).map(tidy).includes(s)).length);
    } else if (ch.sum) {
      const fs = ch.sum.map(field).filter((f): f is FieldInfo => !!f);
      series = fs.map((f) => f.name);
      value = (v) => fs.map((f) => round(rows.filter((r) => has(r, v)).reduce((t, r) => t + (numberOf(r.fields[f.id]) ?? 0), 0)));
    } else if (ch.average) {
      const fs = ch.average.map(field).filter((f): f is FieldInfo => !!f);
      series = fs.map((f) => f.name);
      value = (v) => {
        const mine = rows.filter((r) => has(r, v));
        return fs.map((f) => (mine.length ? round(mine.reduce((t, r) => t + pctOf(f, numberOf(r.fields[f.id]) ?? 0), 0) / mine.length) : null));
      };
    } else {
      series = [ind.noun];
      value = (v) => [rows.filter((r) => has(r, v)).length];
    }
    const blank = rows.filter((r) => !labels(r.fields[bf.id]).some((v) => tidy(v))).length;
    return {
      title: ch.title, kind: ch.kind, by: bf.name, series, top: ch.top ?? null, unit: ch.average ? "%" : "",
      measure: sf ? "split" : ch.sum ? "sum" : ch.average ? "average" : "count",
      good: ch.good ? series.map((s) => ch.good!.test(s)) : null,
      rows: keys.map((k) => ({ label: k, values: value(k) })), records: rows.length, blank,
    };
  }).filter(Boolean);
  return { code: ind.code, title: ind.title, definition: ind.definition, noun: ind.noun, records: records.length, figures, charts, missing };
}

/** A programme's indicators for a country (or both): each table read once, linked records named. */
export async function indicators(token: string, code: string, country: string | null, f: Fetch = fetch) {
  const p = PROJECTS.find((x) => x.code === code);
  const list = INDICATORS.filter((i) => i.project === code);
  if (!p || !list.length) return null;
  const tables = await baseSchema(token, p.baseId, f);
  const read = new Map<string, AirtableRecord[]>();
  const out = [];
  for (const ind of list) {
    const table = tables.find((t) => ind.table.test(t.name));
    if (!table) continue;
    let named = read.get(table.id);
    if (!named) {
      const { records } = await tableRecords(token, p.baseId, table.id, f);
      named = await nameLinkedRecords(token, p.baseId, table, tables, records, f);
      read.set(table.id, named);
    }
    const picked = filterRecords(table, named, { country });
    out.push({ ...indicatorFrom(ind, table, picked.records), table: { id: table.id, name: table.name }, hasCountry: !!picked.countryField });
  }
  return { project: { code: p.code, name: p.name }, country: COUNTRIES.find((c) => c === country) ?? null, indicators: out };
}
