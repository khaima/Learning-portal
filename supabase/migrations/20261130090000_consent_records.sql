-- Consent forms: one adult's signed consent, recorded by a field officer
-- on a phone or tablet (POST /consents; consent.ts checks it). The
-- signature, drawn on screen or a photo of a thumbprint, is a file in the
-- private "consents" bucket, read only through short-lived signed links.
-- Someone changing their mind is recorded as a withdrawal: nothing is
-- deleted.
--
-- Additive only; safe to re-run.

create table if not exists public.consent_records (
  id                 text primary key,
  template           text not null,                      -- the paper form it digitises, e.g. 'media-adults-2027'
  full_name          text not null check (length(btrim(full_name)) between 2 and 200),
  role               text not null,
  phone              text,
  place              text not null default '',           -- the school, group or place
  school_id          text references public.schools(id) on delete set null,
  county             text,
  uses               text[] not null check (cardinality(uses) > 0),   -- the uses agreed; the rest were crossed out
  agreed             boolean not null check (agreed),
  signature_path     text not null,
  signature_kind     text not null check (signature_kind in ('drawn', 'thumbprint')),
  signed_on          date not null,
  language           text not null,
  expires_on         date not null,
  explained_by       uuid references public.profiles(id) on delete set null,
  explained_by_name  text not null,
  created_at         timestamptz not null default now(),  -- entered in the consent database on
  withdrawn_at       timestamptz,
  withdrawn_by       uuid references public.profiles(id) on delete set null,
  withdrawn_by_name  text,
  withdrawn_note     text check (withdrawn_note is null or length(withdrawn_note) <= 500)
);
create index if not exists consent_records_school_idx on public.consent_records (school_id);
create index if not exists consent_records_explained_by_fk_idx on public.consent_records (explained_by);
create index if not exists consent_records_withdrawn_by_fk_idx on public.consent_records (withdrawn_by);

comment on table public.consent_records is 'One adult''s signed consent form (consent.ts). Withdrawn, never deleted; the signature is in the private consents bucket.';

-- Deny-all: only the API (service role) reads and writes it.
alter table public.consent_records enable row level security;
revoke all on public.consent_records from anon, authenticated;

-- The signatures: a private bucket. No policies, so only the service role
-- reaches it; people see a signature through a signed link from the API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('consents', 'consents', false, 400000, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;
