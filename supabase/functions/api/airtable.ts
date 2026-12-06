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
   page explains how to add one. Answers are kept for a few minutes, as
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
  for (const b of bases) {
    try { schemas[b.id] = await baseSchema(token, b.id, f); }
    catch (e) { if (e instanceof AirtableError && e.status === 429) throw e; }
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
  return { countries: COUNTRIES, projects: projects.map((p) => ({ ...p, kpis: kpis[p.code] ?? [] })) };
}
