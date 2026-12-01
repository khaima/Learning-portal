-- Consent forms, editable wording and withdrawals.
--
-- consent_form_versions: the Education Team's published wording for a
-- consent form (POST /consents/forms/:template; consent.ts readWording).
-- Version 1 of every form is the wording built into the portal; each
-- publish adds the next version. A version is never changed, and every
-- signed form records the version it was signed on (template_version), so
-- it always reads as it did when it was signed.
--
-- consent_withdrawals: Form 3, Media Consent Withdrawal Form — who is
-- withdrawing, whose content, all uses or only some, signed by them or
-- recorded by HPF staff for a request made in person or by phone; then the
-- staff box the Education Team completes as the removal goes ahead. When it
-- names the signed consent form it withdraws, that form is marked: withdrawn
-- (all uses) or with those uses withdrawn (consent_records.uses_withdrawn).
--
-- Additive only; safe to re-run.

create table if not exists public.consent_form_versions (
  template          text not null,
  version           integer not null check (version >= 2),
  content           jsonb not null,
  published_at      timestamptz not null default now(),
  published_by      uuid references public.profiles(id) on delete set null,
  published_by_name text not null,
  primary key (template, version)
);
create index if not exists consent_form_versions_published_by_fk_idx on public.consent_form_versions (published_by);

alter table public.consent_records add column if not exists template_version integer not null default 1;
alter table public.consent_records add column if not exists uses_withdrawn text[] not null default '{}';

create table if not exists public.consent_withdrawals (
  id                    text primary key,
  template              text not null default 'media-withdrawal-2027',
  template_version      integer not null default 1,
  requester_name        text not null check (length(btrim(requester_name)) between 2 and 200),
  requester_kind        text not null check (requester_kind in ('parent', 'guardian', 'self')),
  phone                 text,
  received_on           date not null,
  channel               text not null check (channel in ('in_person', 'phone', 'writing')),
  subject_name          text not null,
  subject_grade         text,
  place                 text not null default '',
  school_id             text references public.schools(id) on delete set null,
  county                text,
  content_mentioned     text,
  scope                 text not null check (scope in ('all', 'some')),
  uses                  text[] not null check (cardinality(uses) > 0),
  consent_id            text references public.consent_records(id) on delete set null,
  signature_path        text,
  signature_kind        text check (signature_kind is null or signature_kind in ('drawn', 'thumbprint')),
  signed_on             date,
  recorded_by           uuid references public.profiles(id) on delete set null,
  recorded_by_name      text not null,
  created_at            timestamptz not null default now(),
  -- For HPF staff, completed by the Education Team.
  identity_verified_by  text,
  identity_verified_on  date,
  content_found         text check (content_found is null or length(content_found) <= 2000),
  removal_completed_on  date,
  confirmation_sent_on  date,
  confirmation_method   text check (confirmation_method is null or confirmation_method in ('letter', 'sms')),
  database_updated_by   text,
  representative        text,
  updated_at            timestamptz,
  updated_by_name       text
);
create index if not exists consent_withdrawals_school_idx on public.consent_withdrawals (school_id);
create index if not exists consent_withdrawals_consent_fk_idx on public.consent_withdrawals (consent_id);
create index if not exists consent_withdrawals_recorded_by_fk_idx on public.consent_withdrawals (recorded_by);

comment on table public.consent_form_versions is 'Published wording of a consent form, version 2 on (version 1 is built in). Never changed.';
comment on table public.consent_withdrawals is 'Form 3, Media Consent Withdrawal Form: one request, and the staff box completed as it is carried out.';

-- Deny-all: only the API (service role) reads and writes them.
alter table public.consent_form_versions enable row level security;
alter table public.consent_withdrawals   enable row level security;
revoke all on public.consent_form_versions, public.consent_withdrawals from anon, authenticated;
