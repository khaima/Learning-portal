-- Kobo data cleaning (7 December 2026).
--
-- 1. A new check, "outlier": a number far from the survey's other answers
--    (kobo_pipeline.ts, outlierFence). Like every error, it keeps the
--    submission off the dashboards until a person accepts or excludes it.
-- 2. Clean-ups: M&E excludes duplicates, outliers or other failing checks in
--    one go. Each clean-up is a batch, so it can be undone as one.
-- 3. A survey can clean what each sync brings in, automatically.
--
-- Nothing is deleted: an excluded submission is kept, with who, when and why.
-- KoboToolbox and Airtable are not changed.

alter table public.kobo_record_issues drop constraint if exists kobo_record_issues_rule_check;
alter table public.kobo_record_issues add constraint kobo_record_issues_rule_check
  check (rule in ('required', 'type', 'school', 'county', 'officer', 'duplicate', 'date', 'outlier'));

alter table public.kobo_records add column if not exists review_batch text;
create index if not exists kobo_records_review_batch_idx on public.kobo_records (kobo_form_id, review_batch)
  where review_batch is not null;

alter table public.kobo_forms add column if not exists auto_clean text[] not null default '{}';
alter table public.kobo_forms drop constraint if exists kobo_forms_auto_clean_check;
alter table public.kobo_forms add constraint kobo_forms_auto_clean_check
  check (auto_clean <@ array['duplicate', 'outlier', 'invalid']::text[]);
