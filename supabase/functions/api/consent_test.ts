/**
 * Consent forms (consent.ts, and POST/GET /consents): one adult's signed
 * form per record, checked before it's saved; field officers see their
 * own, the Education Team and M&E everyone's in their area; a withdrawal
 * is recorded, never a deletion.
 *
 *   cd supabase/functions/api
 *   deno test --allow-env --allow-read --config deno.json consent_test.ts
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { addYears, readConsent, readSignature, readWithdrawal, readWithdrawalStaff, readWording } from "./consent.ts";
import { call, freshWorld, SCHOOL, SCHOOL_C, twoCounties } from "./test_world.ts";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const form = (over: Record<string, unknown> = {}) => ({
  template: "media-adults-2027", fullName: "Mary Wanjiru", role: "Parent", phone: "+254 712 345 678", place: "Aitong women's group",
  uses: ["news_media", "donor_updates"], agreed: true, signedOn: "2026-11-01", language: "Kiswahili", signatureKind: "drawn", signature: PNG,
  ...over,
});

Deno.test("consent: five years on, and 29 February in a year without one", () => {
  assertEquals(addYears("2026-11-30", 5), "2031-11-30");
  assertEquals(addYears("2028-02-29", 5), "2033-02-28");
});

Deno.test("consent: a signed form is read in the form's own order, with its expiry", () => {
  const r = readConsent(form(), "2026-11-30").consent;
  assert(r, "saved");
  assertEquals(r.uses, ["donor_updates", "news_media"]);
  assertEquals([r.expiresOn, r.signature.type, r.signature.kind], ["2031-11-01", "image/png", "drawn"]);
});

Deno.test("consent: what stops a form being saved", () => {
  const why = (over: Record<string, unknown>) => {
    const r = readConsent(form(over), "2026-11-30");
    return "error" in r ? r.error : "saved";
  };
  assertEquals(why({ agreed: false }), "They tick the box to agree. If they don't agree, don't record a consent.");
  assertEquals(why({ uses: [] }), "Tick at least one use. If they agree to none, don't record a consent.");
  assertEquals(why({ uses: ["billboards"] }), "One of the uses isn't on this form");
  assertEquals(why({ signedOn: "2026-12-01" }), "The date must be today or earlier");
  assertEquals(why({ signature: "" }), "Ask them to sign in the box");
  assertEquals(why({ signature: "data:image/png;base64,aGVsbG8=" }), "Ask them to sign in the box", "not really a PNG");
  assertEquals(why({ language: " " }), "Say which language the form was explained in");
  assertEquals(why({ template: "other" }), "Choose the consent form");
  assertEquals(readSignature("data:image/png;base64," + "A".repeat(600_000)), null, "too big");
});

Deno.test("consent: a field officer records it; they see their own, the Education Team and M&E see it with its signature", async () => {
  const db = freshWorld();
  const res = await call("POST", "/consents", "tok_field_officer", form({ schoolId: SCHOOL.id, place: "" }));
  assertEquals(res.status, 200, JSON.stringify(res.json));
  const c = res.json.consent;
  assertEquals([c.place, c.county, c.explainedBy, c.expiresOn], [`${SCHOOL.name} (${SCHOOL.code})`, "Narok", "field_officer person", "2031-11-01"]);
  assertEquals(db.consent_records.length, 1);
  assert((db.storage_files ?? []).some((f) => f.bucket === "consents" && f.name === "signature.png"), "the signature is stored privately");
  for (const tok of ["tok_field_officer", "tok_education_team", "tok_me", "tok_super_admin"]) {
    const list = await call("GET", "/consents", tok);
    assertEquals(list.json.consents.map((x: { fullName: string }) => x.fullName), ["Mary Wanjiru"], tok);
    assertEquals(list.json.consents[0].signatureUrl, "https://signed");
  }
  for (const tok of ["tok_teacher", "tok_school_leader", "tok_admin"]) assertEquals((await call("GET", "/consents", tok)).status, 403, tok);
});

Deno.test("consent: only at the officer's own schools, and a withdrawal is recorded once", async () => {
  twoCounties();
  assertEquals((await call("POST", "/consents", "tok_field_officer", form({ schoolId: SCHOOL_C.id }))).status, 403, "Meru isn't theirs");
  const id = (await call("POST", "/consents", "tok_field_officer", form())).json.consent.id;
  assertEquals((await call("POST", `/consents/${id}/withdraw`, "tok_field_officer", {})).status, 403);
  const w = await call("POST", `/consents/${id}/withdraw`, "tok_education_team", { note: "Phoned the office" });
  assertEquals(w.status, 200);
  assertEquals([Boolean(w.json.consent.withdrawnAt), w.json.consent.withdrawnNote], [true, "Phoned the office"]);
  assertEquals((await call("POST", `/consents/${id}/withdraw`, "tok_education_team", {})).status, 409);
  assertEquals((await call("GET", "/consents", "tok_education_team")).json.consents.length, 1, "kept, marked withdrawn");
});

Deno.test("consent: a parent's form covers one to three children, and lasts three years", async () => {
  const parent = (over: Record<string, unknown> = {}) => form({
    template: "media-parents-2027", fullName: "Grace Naserian", role: "Mother", checkedBy: "Head teacher",
    children: [{ name: "Tom Lemayian", grade: "Grade 4", agrees: "yes" }, { name: "Ann Sein", grade: "PP2", agrees: "under7" }, { name: "", grade: "" }],
    ...over,
  });
  const r = readConsent(parent(), "2026-11-30").consent;
  assert(r, "saved");
  assertEquals([r.expiresOn, r.children.length, r.children[1].agrees, r.checkedBy], ["2029-11-01", 2, "under7", "Head teacher"], "empty rows are left out");
  const why = (over: Record<string, unknown>) => {
    const x = readConsent(parent(over), "2026-11-30");
    return "error" in x ? x.error : "saved";
  };
  assertEquals(why({ children: [] }), "Write the child's full name");
  assertEquals(why({ children: [1, 2, 3, 4].map((n) => ({ name: `Child ${n}`, grade: "Grade 4" })) }), "One form covers up to 3 children");
  assertEquals(why({ children: [{ name: "", grade: "Grade 4" }] }), "Write each child's full name");
  assertEquals(why({ role: "" }), "Write how they're related to the child, e.g. mother or guardian");
  assertEquals(readConsent(form({ children: [{ name: "Tom" }] }), "2026-11-30").consent?.children, [], "an adult's form covers no children");

  freshWorld();
  const res = await call("POST", "/consents", "tok_field_officer", parent({ schoolId: SCHOOL.id, place: "" }));
  assertEquals(res.status, 200, JSON.stringify(res.json));
  const saved = res.json.consent;
  assertEquals([saved.template, saved.children.map((k: { name: string }) => k.name), saved.recordsCheckedBy, saved.expiresOn],
    ["media-parents-2027", ["Tom Lemayian", "Ann Sein"], "Head teacher", "2029-11-01"]);
});

Deno.test("consent wording: words only, the uses fixed, and each publish a new version", async () => {
  const wording = (over: Record<string, unknown> = {}) => ({
    title: "Media Consent Form – Adults", intro: "HPF would like to use photos.", agree: "Yes, I agree.",
    uses: [{ key: "donor_updates", label: "Donor updates" }, { key: "web_social", label: "Website" }, { key: "fundraising", label: "Fundraising" }, { key: "news_media", label: "Media" }, { key: "billboards", label: "Billboards" }],
    info: [["Who we are", "HPF Kenya."], ["", ""]], ...over,
  });
  const r = readWording("media-adults-2027", wording()).content;
  assert(r, "read");
  assertEquals((r.uses as { key: string }[]).map((u) => u.key), ["donor_updates", "web_social", "fundraising", "news_media"], "no new uses");
  assertEquals(r.info, [["Who we are", "HPF Kenya."]], "empty rows are left out");
  const why = (tpl: string, over: Record<string, unknown>) => {
    const x = readWording(tpl, wording(over));
    return "error" in x ? x.error : "saved";
  };
  assertEquals(why("media-adults-2027", { agree: "" }), "The form needs the words people agree to");
  assertEquals(why("media-withdrawal-2027", { agree: "" }), "saved", "a withdrawal has nothing to agree to");
  assertEquals(why("media-adults-2027", { uses: [{ key: "donor_updates", label: "Donor updates" }] }), "Every use needs a name");
  assertEquals(why("payroll", {}), "That isn't one of HPF's consent forms");

  freshWorld();
  const first = await call("POST", "/consents/forms/media-adults-2027", "tok_education_team", wording());
  assertEquals([first.status, first.json.version?.version], [200, 2], "version 1 is the built-in wording");
  assertEquals((await call("POST", "/consents/forms/media-adults-2027", "tok_education_team", wording())).json.version.version, 3);
  assertEquals((await call("GET", "/consents/forms", "tok_field_officer")).json.versions.map((v: { version: number }) => v.version), [2, 3]);
  assertEquals((await call("POST", "/consents", "tok_field_officer", form({ templateVersion: 3 }))).json.consent.templateVersion, 3);
  assertEquals((await call("POST", "/consents", "tok_field_officer", form({ templateVersion: 7 }))).status, 400, "not published");
});

Deno.test("withdrawal: what a request needs", () => {
  const req = (over: Record<string, unknown> = {}) => ({
    requesterName: "Grace Naserian", requesterKind: "parent", receivedOn: "2026-11-30", channel: "phone",
    subjectName: "Tom Lemayian", subjectGrade: "Grade 4", place: "Aitong", scope: "some", uses: ["news_media"], ...over,
  });
  const why = (over: Record<string, unknown>) => {
    const x = readWithdrawal(req(over), "2026-12-01");
    return "error" in x ? x.error : "saved";
  };
  assertEquals(why({}), "saved", "by phone, recorded by staff: no signature needed");
  assertEquals(why({ channel: "writing" }), "A written request needs their signature or thumbprint");
  assertEquals(why({ channel: "writing", signature: PNG, signedOn: "2026-11-30" }), "saved");
  assertEquals(why({ uses: [] }), "Tick all uses, or the uses being withdrawn");
  assertEquals(readWithdrawal(req({ scope: "all", uses: [] }), "2026-12-01").withdrawal?.uses, ["donor_updates", "web_social", "fundraising", "news_media"]);
  assertEquals(why({ requesterKind: "aunt" }), "Tick parent, guardian or the person themselves");
  assertEquals(readWithdrawalStaff({ removalCompletedOn: "2027-01-01" }, "2026-12-01").error, "Dates must be today or earlier");
});

Deno.test("withdrawal: recorded by an officer or the Education Team, marks the signed form, and the staff box is completed", async () => {
  const db = freshWorld();
  const some = (await call("POST", "/consents", "tok_field_officer", form())).json.consent.id;
  const all = (await call("POST", "/consents", "tok_field_officer", form({ fullName: "Peter Ole Sankale" }))).json.consent.id;
  const req = (over: Record<string, unknown>) => ({
    requesterName: "Mary Wanjiru", requesterKind: "self", receivedOn: "2026-11-30", channel: "phone",
    subjectName: "Mary Wanjiru", place: "Aitong women's group", scope: "some", uses: ["news_media"], ...over,
  });
  const a = await call("POST", "/consent-withdrawals", "tok_field_officer", req({ consentId: some }));
  assertEquals(a.status, 200, JSON.stringify(a.json));
  assertEquals(db.consent_records.find((r) => r.id === some)?.uses_withdrawn, ["news_media"]);
  const b = await call("POST", "/consent-withdrawals", "tok_education_team", req({ consentId: all, scope: "all", uses: [] }));
  assertEquals(b.status, 200, JSON.stringify(b.json));
  assert(db.consent_records.find((r) => r.id === all)?.withdrawn_at, "withdrawn whole");
  assertEquals((await call("POST", "/consent-withdrawals", "tok_me", req({}))).status, 403);

  const id = b.json.withdrawal.id;
  assertEquals((await call("PATCH", `/consent-withdrawals/${id}`, "tok_field_officer", { identityVerifiedBy: "Jane" })).status, 403);
  const done = await call("PATCH", `/consent-withdrawals/${id}`, "tok_education_team", { identityVerifiedBy: "Jane Akinyi", identityVerifiedOn: "2026-11-30", confirmationMethod: "sms" });
  assertEquals([done.json.withdrawal.identityVerifiedBy, done.json.withdrawal.confirmationMethod, done.json.withdrawal.removalCompletedOn], ["Jane Akinyi", "sms", null]);
  assertEquals((await call("GET", "/consents", "tok_field_officer")).json.withdrawals.map((w: { id: string }) => w.id), [a.json.withdrawal.id], "an officer sees the ones they recorded");
  assertEquals((await call("GET", "/consents", "tok_education_team")).json.withdrawals.length, 2);
});
