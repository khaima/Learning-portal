/* ============================================================
   The M&E Airtable account, read live (GET /me/airtable…;
   airtable-automations-ui.js).

   Read-only: it only ever GETs from Airtable's API — the bases the token
   may see, each base's tables and fields, and a table's records — and
   turns a table into summaries a chart can draw, field by field: counts
   for choices, totals and a spread for numbers, months for dates, how
   full each field is. Nothing is written back.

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
export type FieldInfo = { id: string; name: string; type: string; choices?: string[] };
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
    return (d.tables ?? []).map((t: any) => ({
      id: t.id, name: t.name, primaryFieldId: t.primaryFieldId,
      fields: (t.fields ?? []).map((x: any) => ({
        id: x.id, name: x.name, type: x.type,
        ...(Array.isArray(x.options?.choices) ? { choices: x.options.choices.map((c: any) => c.name) } : {}),
      })),
    }));
  });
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
  const bins: { label: string; value: number }[] = [];
  if (min === max) bins.push({ label: fmt(min), value: nums.length });
  else {
    const k = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(nums.length))));
    const w = (max - min) / k;
    for (let i = 0; i < k; i++) {
      const lo = min + i * w, hi = i === k - 1 ? max : lo + w;
      bins.push({ label: `${fmt(lo)}–${fmt(hi)}`, value: nums.filter((v) => (i === k - 1 ? v >= lo && v <= hi : v >= lo && v < hi)).length });
    }
  }
  return { sum: round(sum), average: round(sum / nums.length), min, max, bins };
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
    return { ...base, kind: "choice", choices };
  }
  return { ...base, kind: "text", distinct: choices.distinct };
}

/** A table, field by field, with its first rows to look at. */
export function summarizeTable(table: TableInfo, records: AirtableRecord[], truncated = false) {
  const fields = table.fields.map((f) => summarizeField(f, records.map((r) => r.fields[f.id])));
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
