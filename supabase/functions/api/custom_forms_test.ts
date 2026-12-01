/**
 * Forms the Education Team designs (custom_forms.ts, and /custom-forms):
 * a design is checked before it is published; field officers see published
 * forms only and fill them in; a filled-in form keeps its version; the
 * Education Team completes its staff box.
 *
 *   cd supabase/functions/api
 *   deno test --allow-env --allow-read --config deno.json custom_forms_test.ts
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { readDefinition, readStaff, readSubmission } from "./custom_forms.ts";
import { call, freshWorld, SCHOOL, SCHOOL_C, twoCounties } from "./test_world.ts";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const design = (over: Record<string, unknown> = {}) => ({
  title: "Photo day register", formNo: "Form 4 · 2027", intro: "Who is in the photos, and what they agree to.",
  sections: [
    { title: "Your details", fields: [
      { id: "name", type: "text", label: "Full name", required: true },
      { id: "school", type: "school", label: "School or place", required: true },
      { id: "kind", type: "choice", label: "You are", options: ["Parent", "Teacher", "Other"], required: true },
    ] },
    { title: "The children", fields: [
      { id: "note", type: "paragraph", label: "Write each child in the photo." },
      { id: "kids", type: "table", label: "Children", columns: ["Name", "Grade"], rows: 3 },
      { id: "days", type: "checks", label: "Days", options: ["Monday", "Tuesday"] },
    ] },
  ],
  agree: "Yes, I agree.", signature: { label: "Signature:" },
  staff: [{ id: "checked_by", type: "text", label: "Checked by" }, { id: "checked_on", type: "date", label: "Date" }],
  page2: { title: "About this form", rows: [["Why", "To keep a record."], ["", ""]] },
  ...over,
});
const filled = (over: Record<string, unknown> = {}) => ({
  answers: { name: "Grace Naserian", kind: "Parent", kids: [["Tom", "Grade 4"], ["", ""]], days: ["Monday", "Sunday"] },
  schoolId: SCHOOL.id, agreed: true, signature: PNG, signedOn: "2026-11-30", ...over,
});
function readDesign() {
  const r = readDefinition(design()).definition;
  assert(r, "read");
  return r;
}

Deno.test("designed forms: a design is checked", () => {
  const d = readDesign();
  assertEquals([d.sections.length, d.page2?.rows.length, d.staff?.length], [2, 1, 2], "an empty page 2 row is left out");
  const why = (over: Record<string, unknown>) => {
    const r = readDefinition(design(over));
    return "error" in r ? r.error : "saved";
  };
  assertEquals(why({ title: " " }), "The form needs a title");
  assertEquals(why({ sections: [{ title: "Only words", fields: [{ id: "p", type: "paragraph", label: "Hello" }] }] }), "Add at least one field to fill in");
  assertEquals(why({ sections: [{ title: "A", fields: [{ id: "a", type: "text", label: "One" }, { id: "a", type: "text", label: "Two" }] }] }), "Each field needs its own short name");
  assertEquals(why({ sections: [{ title: "A", fields: [{ id: "a", type: "choice", label: "Pick", options: ["Only"] }] }] }), "“Pick” needs at least two options");
  assertEquals(why({ sections: [{ title: "A", fields: [{ id: "a", type: "video", label: "Film" }] }] }), "One of the fields is of a kind the designer doesn't know");
  assertEquals(why({ page2: { rows: [] } }), "Page 2 needs at least one row, or leave it out");
});

Deno.test("designed forms: what is filled in is checked against the design", () => {
  const d = readDesign();
  const s = readSubmission(d, filled(), "2026-12-01").submission;
  assert(s, "saved");
  assertEquals(s.answers.kids, [["Tom", "Grade 4"]], "empty rows are left out");
  assertEquals(s.answers.days, ["Monday"], "only the form's own options");
  const why = (over: Record<string, unknown>) => {
    const r = readSubmission(d, filled(over), "2026-12-01");
    return "error" in r ? r.error : "saved";
  };
  assertEquals(why({ answers: { kind: "Parent" } }), "Fill in “Full name”");
  assertEquals(why({ answers: { name: "Grace", kind: "Chief" } }), "Choose one of the options for “You are”");
  assertEquals(why({ agreed: false }), "They tick the box to agree. If they don't agree, don't save the form.");
  assertEquals(why({ signature: "" }), "Ask them to sign above the line, or attach a photo of their thumbprint");
  assertEquals(why({ schoolId: null, place: "" }), "Choose the school, or write the place, for “School or place”");
  assertEquals(readStaff(d, { checked_on: "2027-01-01" }, "2026-12-01").error, "“Date” must be today or earlier");
});

Deno.test("designed forms: drafted, published, filled in by a field officer, and completed by the Education Team", async () => {
  const db = freshWorld();
  const made = await call("POST", "/custom-forms", "tok_education_team", { definition: design() });
  assertEquals(made.status, 200, JSON.stringify(made.json));
  const id = made.json.form.id;
  assertEquals((await call("GET", "/custom-forms", "tok_field_officer")).json.forms, [], "a draft isn't shown to field officers");
  assertEquals((await call("POST", `/custom-forms/${id}/submissions`, "tok_field_officer", filled())).status, 404, "nor can they fill it in");
  const pub = await call("POST", `/custom-forms/${id}/publish`, "tok_education_team", {});
  assertEquals([pub.status, pub.json.form.status, pub.json.form.versions.length], [200, "published", 1]);
  const seen = (await call("GET", "/custom-forms", "tok_field_officer")).json.forms;
  assertEquals([seen.length, seen[0].draft], [1, undefined], "published, without the draft");

  const sub = await call("POST", `/custom-forms/${id}/submissions`, "tok_field_officer", filled());
  assertEquals(sub.status, 200, JSON.stringify(sub.json));
  assertEquals([sub.json.submission.version, sub.json.submission.place, sub.json.submission.county], [1, `${SCHOOL.name} (${SCHOOL.code})`, "Narok"]);
  assert((db.storage_files ?? []).some((f) => f.bucket === "consents" && f.name === "signature.png"));

  // Republished: what was filled in keeps version 1.
  await call("PUT", `/custom-forms/${id}`, "tok_education_team", { definition: design({ title: "Photo day register (2028)" }) });
  assertEquals((await call("POST", `/custom-forms/${id}/publish`, "tok_education_team", {})).json.form.versions.length, 2);
  const list = (await call("GET", "/custom-form-submissions", "tok_education_team")).json.submissions;
  assertEquals([list.length, list[0].version, list[0].signatureUrl], [1, 1, "https://signed"]);
  assertEquals((await call("GET", "/custom-form-submissions", "tok_teacher")).status, 403);

  const sid = sub.json.submission.id;
  assertEquals((await call("PATCH", `/custom-form-submissions/${sid}`, "tok_field_officer", { staff: { checked_by: "Me" } })).status, 403);
  const done = await call("PATCH", `/custom-form-submissions/${sid}`, "tok_education_team", { staff: { checked_by: "Jane Akinyi", checked_on: "2026-11-30" } });
  assertEquals([done.status, done.json.submission.staff.checked_by], [200, "Jane Akinyi"]);

  await call("POST", `/custom-forms/${id}/archive`, "tok_education_team", { archived: true });
  assertEquals((await call("GET", "/custom-forms", "tok_field_officer")).json.forms, [], "archived: no longer offered");
  assertEquals((await call("GET", "/custom-forms", "tok_me")).json.forms.length, 1, "M&E still sees it, to read what was filled in");
});

Deno.test("designed forms: a field officer only at their own schools", async () => {
  twoCounties();
  const id = (await call("POST", "/custom-forms", "tok_education_team", { definition: design() })).json.form.id;
  await call("POST", `/custom-forms/${id}/publish`, "tok_education_team", {});
  assertEquals((await call("POST", `/custom-forms/${id}/submissions`, "tok_field_officer", filled({ schoolId: SCHOOL_C.id }))).status, 403);
});
