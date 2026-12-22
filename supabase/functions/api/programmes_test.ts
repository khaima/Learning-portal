import { assertEquals } from "jsr:@std/assert@1";
import { forProgramme, portalSections, programmeOfSurvey, programmeOfVisit } from "./programmes.ts";

Deno.test("programmes: field visits by type, Kobo surveys by title", () => {
  assertEquals(["Learning", "Infrastructure", "ICT", "MEP", "Teacher support", null].map(programmeOfVisit), ["QEP", "INF", "QEP", "MEP", "QEP", "QEP"]);
  assertEquals([
    "Learner Assessment Tool- SUMMA Endline Evaluation", "HPF Teach2030 Adoption Barrier Survey 2026", "Classroom Observation Guide_Outcome 3",
    "Infrastructure inspection 2027", "MEP follow-up", "Coffee farmers baseline", "IT Academy intake", "SDP activity log",
  ].map(programmeOfSurvey), ["QEP", "QEP", "QEP", "INF", "MEP", "SDP", "SDP", "SDP"]);
  assertEquals(portalSections("INF"), ["field", "kobo"]);
  assertEquals(portalSections("ALL"), portalSections("QEP"));
});

Deno.test("programmes: the records narrowed to one programme", () => {
  const d = {
    fieldReports: [{ id: 1, visit_type: "Learning" }, { id: 2, visit_type: "Infrastructure" }],
    koboForms: [{ id: "a", title: "Learner assessment" }, { id: "b", title: "Infra inspection" }],
    koboRecords: [{ id: "r1", kobo_form_id: "a" }, { id: "r2", kobo_form_id: "b" }],
    koboSubmissions: [{ kobo_form_id: "a" }, { kobo_form_id: "b" }],
    koboIssues: [{ record_id: "r1" }, { record_id: "r2" }],
    learners: [{ id: "l" }],
  };
  const inf = forProgramme(d, "INF");
  assertEquals([inf.fieldReports.map((r) => r.id), inf.koboForms.map((f) => f.id), inf.koboRecords.map((r) => r.id), inf.koboIssues.map((i) => i.record_id)],
    [[2], ["b"], ["r2"], ["r2"]]);
  assertEquals(inf.learners, d.learners, "everything else as it was");
});
