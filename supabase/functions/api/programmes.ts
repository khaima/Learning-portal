/* ============================================================
   HPF's programmes on the Staff dashboard (GET /staff/dashboard…).

   The programmes are Airtable's (airtable.ts PROJECTS). The portal and
   KoboToolbox don't record one, so each activity is placed by what it is
   (agreed 22 December 2026):
     - learning, teachers, the library, assessments → QEP, the learning
       programme the portal itself runs;
     - a field visit by its type: Infrastructure → INF, MEP → MEP, every
       other type (Learning, ICT, Teacher support) → QEP;
     - a Kobo survey by its title: "Infra…" → INF, "MEP"/"Micro-enterprise"
       → MEP, "Coffee"/"IT Academy"/"Skills development"/SDC/SDI/SDP → SDP,
       any other → QEP.
   ============================================================ */

export const PROGRAMMES = [
  { code: "QEP", name: "Quality Education Programme" },
  { code: "INF", name: "Infrastructure" },
  { code: "MEP", name: "Micro-Enterprise Programme" },
  { code: "SDP", name: "Skills Development Programme" },
] as const;
export type ProgrammeCode = (typeof PROGRAMMES)[number]["code"];
export const isProgramme = (v: unknown): v is ProgrammeCode => PROGRAMMES.some((p) => p.code === v);

/** A field visit's programme, from its type. */
export function programmeOfVisit(type: unknown): ProgrammeCode {
  const t = String(type ?? "");
  if (/infra/i.test(t)) return "INF";
  if (/^\s*MEP\b|micro-?enterprise/i.test(t)) return "MEP";
  return "QEP";
}

/** A Kobo survey's programme, from its title. */
export function programmeOfSurvey(title: unknown): ProgrammeCode {
  const t = String(title ?? "");
  if (/infra/i.test(t)) return "INF";
  if (/\bMEP\b|micro-?enterprise/i.test(t)) return "MEP";
  if (/coffee|\bSD[CIP]\b|IT academy|skills development/i.test(t)) return "SDP";
  return "QEP";
}

/** The parts of the dashboard the portal and Kobo fill for each choice. */
export function portalSections(code: ProgrammeCode | "ALL"): string[] {
  if (code === "ALL" || code === "QEP") return ["results", "field", "kobo", "learning", "teachers", "resources", "schools", "findings"];
  if (code === "INF" || code === "MEP") return ["field", "kobo"];
  return ["kobo"];
}

type Rowish = Record<string, any>;
/** The records narrowed to one programme's field visits and Kobo surveys. */
export function forProgramme<T extends { fieldReports: Rowish[]; koboForms: Rowish[]; koboRecords: Rowish[]; koboSubmissions: Rowish[]; koboIssues?: Rowish[] }>(
  d: T, code: ProgrammeCode,
): T {
  const forms = d.koboForms.filter((f) => programmeOfSurvey(f.title) === code);
  const ids = new Set(forms.map((f) => f.id));
  const records = d.koboRecords.filter((r) => ids.has(r.kobo_form_id));
  const recordIds = new Set(records.map((r) => r.id));
  return {
    ...d,
    fieldReports: d.fieldReports.filter((r) => programmeOfVisit(r.visit_type) === code),
    koboForms: forms,
    koboRecords: records,
    koboSubmissions: d.koboSubmissions.filter((s) => ids.has(s.kobo_form_id)),
    ...(d.koboIssues ? { koboIssues: d.koboIssues.filter((i) => recordIds.has(i.record_id)) } : {}),
  };
}
