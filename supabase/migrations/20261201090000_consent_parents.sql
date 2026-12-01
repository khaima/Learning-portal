-- Consent forms for parents and guardians (Form 1, Media Consent Form –
-- Parents and Guardians): the children one form covers — up to three, each
-- with their grade and, for a child of 7 or over, whether they agree, as
-- HPF staff noted it — and who checked the signer against the school's
-- records. A form for an adult (Form 2) covers no children.
--
-- Additive only; safe to re-run.

alter table public.consent_records add column if not exists children jsonb not null default '[]'::jsonb;
alter table public.consent_records add column if not exists records_checked_by text
  check (records_checked_by is null or length(records_checked_by) <= 120);

comment on column public.consent_records.children is 'Form 1: [{name, grade, agrees: yes | no | under7 | ""}], at most three.';
comment on column public.consent_records.records_checked_by is 'Form 1: who checked the signer against the school''s records.';
