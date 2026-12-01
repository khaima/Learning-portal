-- Forms the Education Team designs (custom_forms.ts; the "Created forms"
-- tab of the consent archive). A form is laid out like HPF's consent forms —
-- numbered sections of fields, and if it needs them words to agree to, a
-- signature, a "For HPF staff" box and a page 2 — and is filled in by field
-- officers.
--
-- custom_forms: the form and its draft, as the Education Team builds it;
-- draft, published (field officers see it) or archived (they no longer do).
-- custom_form_versions: each publish, never changed afterwards.
-- custom_form_submissions: one filled-in form, with the version it was
-- filled in on, its signature (in the private consents bucket) and the
-- staff box the Education Team completes. Nothing is deleted.
--
-- Additive only; safe to re-run.

create table if not exists public.custom_forms (
  id               text primary key,
  status           text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  draft            jsonb not null,
  created_by       uuid references public.profiles(id) on delete set null,
  created_by_name  text not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  updated_by_name  text
);
create index if not exists custom_forms_created_by_fk_idx on public.custom_forms (created_by);

create table if not exists public.custom_form_versions (
  form_id           text not null references public.custom_forms(id) on delete restrict,
  version           integer not null check (version >= 1),
  definition        jsonb not null,
  published_at      timestamptz not null default now(),
  published_by      uuid references public.profiles(id) on delete set null,
  published_by_name text not null,
  primary key (form_id, version)
);
create index if not exists custom_form_versions_published_by_fk_idx on public.custom_form_versions (published_by);

create table if not exists public.custom_form_submissions (
  id                    text primary key,
  form_id               text not null references public.custom_forms(id) on delete restrict,
  version               integer not null,
  answers               jsonb not null default '{}'::jsonb,
  agreed                boolean not null default false,
  signature_path        text,
  signature_kind        text check (signature_kind is null or signature_kind in ('drawn', 'thumbprint')),
  signed_on             date,
  place                 text not null default '',
  school_id             text references public.schools(id) on delete set null,
  county                text,
  submitted_by          uuid references public.profiles(id) on delete set null,
  submitted_by_name     text not null,
  created_at            timestamptz not null default now(),
  staff                 jsonb not null default '{}'::jsonb,
  staff_updated_at      timestamptz,
  staff_updated_by_name text
);
create index if not exists custom_form_submissions_form_idx on public.custom_form_submissions (form_id, version);
create index if not exists custom_form_submissions_school_idx on public.custom_form_submissions (school_id);
create index if not exists custom_form_submissions_submitted_by_fk_idx on public.custom_form_submissions (submitted_by);

comment on table public.custom_forms is 'A form the Education Team designs in the consent forms'' style; its draft and whether field officers see it.';
comment on table public.custom_form_versions is 'Each published version of a designed form. Never changed.';
comment on table public.custom_form_submissions is 'One filled-in designed form, on the version it was filled in on, and its staff box.';

-- Deny-all: only the API (service role) reads and writes them.
alter table public.custom_forms            enable row level security;
alter table public.custom_form_versions    enable row level security;
alter table public.custom_form_submissions enable row level security;
revoke all on public.custom_forms, public.custom_form_versions, public.custom_form_submissions from anon, authenticated;
