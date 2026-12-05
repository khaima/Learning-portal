/* ============================================================
   The M&E Airtable account's automations (GET /me/airtable-automations;
   airtable-automations-ui.js).

   Airtable's API doesn't list automations or their runs, so this is a
   snapshot read by hand from each base's Automations tab — nothing in
   Airtable was changed to make it. "Not captured" is a trigger or action
   the list view didn't show. To bring it up to date, edit the rows and
   SNAPSHOT_DATE here and release as usual.
   ============================================================ */

export const SNAPSHOT_DATE = "2026-12-05";

export type AirtableBase = { name: string; baseId: string; purpose: string };
export type Automation = {
  id: string; base: string; section: string; name: string; on: boolean;
  trigger: string; action: string; reaches: string; flag: string; note: string;
};

export const BASES: readonly AirtableBase[] = [
  { name: "Base 0", baseId: "appKrszB9B9sZ7Kbs", purpose: "Schools, donors, programmes, enrolment" },
  { name: "QEP", baseId: "appJZZxgNUEbh2Oi9", purpose: "Quality education: teachers, learners, training, observation" },
  { name: "Infrastructure", baseId: "appayLMkXO4vCD41y", purpose: "Funding pipeline, projects, payments, inspections" },
  { name: "SDP", baseId: "appCxUs50qkzdJX7C", purpose: "SDP base (no automations)" },
];

export const AUTOMATIONS: readonly Automation[] = [
  { id: "B0-01", base: "Base 0", section: "Schools & enrolment", name: "Enrollment – create yearly School total rows", on: true, trigger: "Scheduled (daily)", action: "Create records", reaches: "Airtable only", flag: "", note: "Creates one blank School total Classes row per Active/On-going/Completed school with no row for the current entry year (Kenya from 1 Jan, Nepal from 1 May)." },
  { id: "B0-02", base: "Base 0", section: "Schools & enrolment", name: "Schools – set new school to Upcoming", on: true, trigger: "Record matches conditions", action: "Update record", reaches: "Airtable only", flag: "", note: "Sets School Status = Upcoming when a school has an ID but no status (e.g. from the Add School form)." },
  { id: "B0-03", base: "Base 0", section: "Schools & enrolment", name: "Monthly Update – reminder to refresh manual indicators", on: true, trigger: "Scheduled", action: "Send email", reaches: "Email", flag: "", note: "" },
  { id: "B0-04", base: "Base 0", section: "Schools & enrolment", name: "Generate School ID", on: true, trigger: "Record matches conditions", action: "Run script", reaches: "Script", flag: "", note: "" },
  { id: "QEP-01", base: "QEP", section: "Teacher IDs", name: "New Automated ID (on teachers log table)", on: true, trigger: "Not captured", action: "Run script", reaches: "Script", flag: "", note: "Builds T_SchoolID_Seq teacher IDs." },
  { id: "QEP-02", base: "QEP", section: "Teacher IDs", name: "Automated ID for existing records in teachers log", on: false, trigger: "Scheduled", action: "Run script", reaches: "Script", flag: "Switched off", note: "Back-fill script; likely done its job." },
  { id: "QEP-03", base: "QEP", section: "Duplicate detection", name: "Teacher training duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-04", base: "QEP", section: "Duplicate detection", name: "Learners' activity duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-05", base: "QEP", section: "Duplicate detection", name: "School results duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-06", base: "QEP", section: "Duplicate detection", name: "Nyansapo literacy duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-07", base: "QEP", section: "Duplicate detection", name: "Nyansapo numeracy duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-08", base: "QEP", section: "Duplicate detection", name: "Digital skills duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-09", base: "QEP", section: "Duplicate detection", name: "Classroom observation duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-10", base: "QEP", section: "Duplicate detection", name: "Leaders Gov and Sch Mngmt duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-11", base: "QEP", section: "Duplicate detection", name: "Leaders training duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-12", base: "QEP", section: "Duplicate detection", name: "Parents' training duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-13", base: "QEP", section: "Duplicate detection", name: "SEL Kenya duplicate detection", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "", note: "" },
  { id: "QEP-14", base: "QEP", section: "Duplicate detection", name: "CASEL Nepal duplicate detection copy", on: true, trigger: "Not captured", action: "Flag duplicates + email team", reaches: "Email", flag: "Named as a copy", note: "Still called \"copy\": check it targets the CASEL Nepal table, then rename." },
  { id: "QEP-15", base: "QEP", section: "Classroom observation", name: "Extract Month, Year, and Quarter in the classroom observation", on: false, trigger: "Not captured", action: "Not captured", reaches: "Airtable only", flag: "Switched off", note: "" },
  { id: "QEP-16", base: "QEP", section: "Other", name: "Automation 1", on: false, trigger: "Not captured", action: "Not captured", reaches: "Airtable only", flag: "Unnamed", note: "Default name and off: candidate for deletion or naming." },
  { id: "INF-01", base: "Infrastructure", section: "Funding Pipeline", name: "P2 · Added pipeline line: set Phase + checks", on: true, trigger: "Not captured", action: "Update record", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-02", base: "Infrastructure", section: "Finance to Infrastructure Pipeline", name: "INF: Pipeline to Activity", on: true, trigger: "Not captured", action: "Create/update records", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-03", base: "Infrastructure", section: "Kenya Weekly Forms", name: "P8 07:00 digest", on: true, trigger: "Scheduled (07:00)", action: "Send email", reaches: "Email", flag: "", note: "" },
  { id: "INF-04", base: "Infrastructure", section: "Kenya Weekly Forms", name: "P9 capture baseline", on: true, trigger: "Not captured", action: "Update record", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-05", base: "Infrastructure", section: "Kenya Weekly Forms", name: "P6 funded line → phase + Infra Project", on: true, trigger: "Not captured", action: "Create/update records", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-06", base: "Infrastructure", section: "Kenya Weekly Forms", name: "P11 Gantt bars", on: true, trigger: "Not captured", action: "Update record", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-07", base: "Infrastructure", section: "Kenya Weekly Forms", name: "INF allocation → pipeline line by Match Key", on: true, trigger: "Not captured", action: "Link records", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-08", base: "Infrastructure", section: "Kenya Weekly Forms", name: "P5+7 line funded → On-going", on: true, trigger: "Not captured", action: "Update record", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-09", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S0", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-10", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S1", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-11", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S2", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-12", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S3", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-13", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S4", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-14", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S5", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-15", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S6", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot." },
  { id: "INF-16", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Scope revision · S8", on: true, trigger: "Not captured", action: "Update record / email Ops + Finance", reaches: "Email", flag: "", note: "Name shortened in this snapshot. No S7 seen." },
  { id: "INF-17", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Excellence Program ID", on: true, trigger: "Not captured", action: "Run script", reaches: "Script", flag: "", note: "" },
  { id: "INF-18", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD - Run check (GitHub)", on: true, trigger: "Not captured", action: "Call GitHub", reaches: "GitHub", flag: "", note: "" },
  { id: "INF-19", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD - Retired → unpublish (GitHub)", on: true, trigger: "Not captured", action: "Call GitHub", reaches: "GitHub", flag: "", note: "" },
  { id: "INF-20", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD - No Upcoming line left → Retire PD", on: true, trigger: "Not captured", action: "Update record", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-21", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD - Approved → publish (GitHub)", on: true, trigger: "Not captured", action: "Call GitHub", reaches: "GitHub", flag: "", note: "" },
  { id: "INF-22", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Fully Paid: advance stage when cash received", on: true, trigger: "Not captured", action: "Update Salesforce", reaches: "Salesforce", flag: "", note: "" },
  { id: "INF-23", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Fully Paid: draft email to Ops + Finance", on: true, trigger: "Not captured", action: "Send email", reaches: "Email", flag: "", note: "" },
  { id: "INF-24", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Completed Infra Projects to Facility Inspection Table", on: true, trigger: "Not captured", action: "Create record", reaches: "Airtable only", flag: "", note: "" },
  { id: "INF-25", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD-R1", on: false, trigger: "Not captured", action: "Not captured", reaches: "GitHub", flag: "Switched off", note: "" },
  { id: "INF-26", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD-R2", on: false, trigger: "Not captured", action: "Not captured", reaches: "GitHub", flag: "Switched off", note: "" },
  { id: "INF-27", base: "Infrastructure", section: "Kenya Weekly Forms", name: "PD-R3", on: false, trigger: "Not captured", action: "Not captured", reaches: "GitHub", flag: "Switched off", note: "" },
  { id: "INF-28", base: "Infrastructure", section: "Kenya Weekly Forms", name: "Tracker - rebuild page on key edits (GitHub)", on: false, trigger: "Not captured", action: "Call GitHub", reaches: "GitHub", flag: "Switched off", note: "" },
  { id: "INF-29", base: "Infrastructure", section: "Kenya Weekly Forms", name: "First payment: advance stage to Partially Paid", on: false, trigger: "Not captured", action: "Update record", reaches: "Salesforce", flag: "Switched off", note: "Its pair, \"Fully Paid: advance stage\", is on: check partial payments are still tracked." },
];

/** What reaches outside Airtable (an email, GitHub, Salesforce). */
export const OUTSIDE = new Set(["Email", "GitHub", "Salesforce"]);

/** The snapshot, its totals and its counts by base, section and what each reaches. */
export function airtableAutomations() {
  const count = (rows: readonly Automation[]) => {
    const on = rows.filter((r) => r.on).length;
    return { total: rows.length, on, off: rows.length - on };
  };
  const groupBy = (key: (r: Automation) => string) => {
    const m = new Map<string, Automation[]>();
    for (const r of AUTOMATIONS) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
    return m;
  };
  const sections = groupBy((r) => `${r.base}|${r.section}`);
  const reaches = groupBy((r) => r.reaches);
  return {
    snapshotDate: SNAPSHOT_DATE,
    source: "Read by hand from each base's Automations tab in Airtable (the Airtable API doesn't list automations).",
    totals: { ...count(AUTOMATIONS), flagged: AUTOMATIONS.filter((r) => r.flag).length, outside: AUTOMATIONS.filter((r) => OUTSIDE.has(r.reaches)).length, bases: BASES.length },
    bases: BASES.map((b) => ({ ...b, ...count(AUTOMATIONS.filter((r) => r.base === b.name)) })),
    sections: [...sections.values()].map((rows) => ({ base: rows[0].base, section: rows[0].section, ...count(rows) })),
    reaches: [...reaches].map(([name, rows]) => ({ name, ...count(rows) })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    automations: AUTOMATIONS,
  };
}
