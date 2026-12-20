-- =====================================================================
-- DRAFT v2 — NOT APPLIED. FOR READING ONLY.
-- Design: docs/design/legal-temporal-structure.md (v2, after safi's review 20/12/2026).
-- Do not run until safi gives FINAL approval. When approved, it is applied
-- first on a Supabase branch for test case 10 (migration + guarded rollback),
-- never directly on production.
-- Everything here is ADDITIVE: no column is dropped, renamed or retyped.
-- =====================================================================

-- ---------- 1. Date precision type (no invented dates) ----------
-- A date is stored as a range [min, max] plus its precision.
-- year-only "2009"  -> min 2009-01-01, max 2009-12-31, precision 'year'
-- unknown           -> min null, max null, precision 'unknown'
do $$ begin
  create type public.date_precision as enum ('day','month','year','unknown');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.legal_verification as enum
    ('gazette_verified','official_consolidated','historical_unofficial',
     'date_unverified','conflicting_sources','unverified');
exception when duplicate_object then null; end $$;

-- ---------- 2. Law-level dates (enacted / published / in force / ended) ----------
alter table public.laws
  add column if not exists enacted_min date,
  add column if not exists enacted_max date,
  add column if not exists enacted_precision public.date_precision not null default 'unknown',
  add column if not exists published_min date,
  add column if not exists published_max date,
  add column if not exists published_precision public.date_precision not null default 'unknown',
  add column if not exists effective_from_min date,
  add column if not exists effective_from_max date,
  add column if not exists effective_from_precision public.date_precision not null default 'unknown',
  add column if not exists effective_to_min date,
  add column if not exists effective_to_max date,
  add column if not exists effective_to_precision public.date_precision not null default 'unknown',
  add column if not exists date_conflict boolean not null default false,
  add column if not exists transitional_provisions_ar text,
  add column if not exists retroactivity text
    check (retroactivity in ('none_stated','explicit_retroactive','explicit_immediate','special_transitional'));
-- Existing laws.date_issued / date_effective / date_repealed are NOT touched or copied
-- automatically; each value is copied only with a source claim (table 4).

-- ---------- 3. Article nature + article versions ----------
alter table public.articles
  add column if not exists norm_nature text not null default 'unclassified'
    check (norm_nature in ('criminal_substantive','criminal_procedural','civil_substantive',
                           'civil_procedural','regulatory','unclassified'));

create table if not exists public.article_versions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete restrict,
  version_no int not null,
  action text not null check (action in ('original','amended','replaced','inserted','repealed')),
  content_ar text,                           -- null only when action = 'repealed'
  amending_law_id uuid references public.laws(id),
  amending_provision text,                   -- e.g. «البند 3 من قانون التعديل 2009»
  effective_from_min date,
  effective_from_max date,
  effective_from_precision public.date_precision not null default 'unknown',
  effective_to_min date,
  effective_to_max date,
  effective_to_precision public.date_precision not null default 'unknown',
  date_conflict boolean not null default false,
  transitional_provisions_ar text,
  retroactivity text
    check (retroactivity in ('none_stated','explicit_retroactive','explicit_immediate','special_transitional')),
  source_references jsonb not null default '[]'::jsonb,   -- [{title, url, page, source_type}]
  verification_status public.legal_verification not null default 'unverified',
  verification_notes_ar text,
  legacy_amendment_id uuid references public.amendments(id),  -- keeps the old row's id
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (article_id, version_no),
  check (action = 'repealed' or content_ar is not null),
  check (effective_from_min is null or effective_from_max is null or effective_from_min <= effective_from_max),
  check (effective_to_min is null or effective_to_max is null or effective_to_min <= effective_to_max),
  check (effective_from_precision <> 'unknown' or (effective_from_min is null and effective_from_max is null)),
  check (effective_to_precision <> 'unknown' or (effective_to_min is null and effective_to_max is null))
);
-- Overlap rule (certain versions only): enforced by a check in the review step / trigger,
-- not by an exclusion constraint, because uncertain ranges may legitimately touch.

-- ---------- 4. Every date claim with its source ----------
create table if not exists public.legal_date_claims (
  id uuid primary key default gen_random_uuid(),
  law_id uuid references public.laws(id) on delete restrict,
  article_version_id uuid references public.article_versions(id) on delete restrict,
  date_kind text not null check (date_kind in ('enacted','published','effective_from','effective_to')),
  value_min date,
  value_max date,
  precision public.date_precision not null,
  source_title text not null,
  source_url text,
  source_page text,
  source_type text not null check (source_type in ('gazette','official_consolidated','historical_unofficial','secondary')),
  verification_status public.legal_verification not null default 'unverified',
  note_ar text,
  created_at timestamptz not null default now(),
  check ((law_id is null) <> (article_version_id is null))
);

-- ---------- 5. Model answers: separate fields ----------
alter table public.eq_solutions
  add column if not exists law_as_of_min date,
  add column if not exists law_as_of_max date,
  add column if not exists law_as_of_precision public.date_precision not null default 'unknown',
  add column if not exists historical_law_ar text,
  add column if not exists subsequent_developments_ar text,
  add column if not exists verification_notes_ar text,
  add column if not exists source_references jsonb not null default '[]'::jsonb,
  add column if not exists verification_status public.legal_verification not null default 'unverified';

alter table public.eq_citations
  add column if not exists article_version_id uuid references public.article_versions(id);

-- ---------- 6. Judgments: judgment date vs rule origin ----------
alter table public.legal_principle_events
  add column if not exists judgment_date_min date,
  add column if not exists judgment_date_max date,
  add column if not exists judgment_date_precision public.date_precision not null default 'unknown',
  add column if not exists applied_article_version_id uuid references public.article_versions(id),
  add column if not exists interpretive_of_earlier_rule boolean not null default false;

alter table public.legal_principles
  add column if not exists rule_origin_min date,
  add column if not exists rule_origin_max date,
  add column if not exists rule_origin_precision public.date_precision not null default 'unknown',
  add column if not exists rule_origin_basis text
    check (rule_origin_basis in ('statute','earlier_precedent','custom','unknown')),
  add column if not exists rule_origin_ref text,
  add column if not exists rule_origin_note_ar text;
-- first_known_year is kept and NOT copied into rule_origin_* without verification.

-- ---------- 7. RLS (mirror existing policies) ----------
alter table public.article_versions enable row level security;
alter table public.legal_date_claims enable row level security;
-- anon: read article_versions / claims only where the parent article/law is public
-- and reviewed_by is not null. Editors (is_admin_aal2 / is_eq_editor): full access.
-- (Exact policies written at approval time against the live policies.)

-- =====================================================================
-- 8. Footnote migration for the 3 solutions — DRY RUN FIRST, then guarded
-- =====================================================================
-- Dry run: shows what would change, changes nothing.
-- select id,
--        length(application_ar) - length(replace(application_ar, '────────', '')) = length('────────') as one_separator,
--        split_part(application_ar, E'\n\n────────\n', 1) as new_application,
--        split_part(application_ar, E'\n\n────────\n', 2) as new_subsequent,
--        split_part(application_ar, E'\n\n────────\n', 1) || E'\n\n────────\n' ||
--        split_part(application_ar, E'\n\n────────\n', 2) = application_ar as lossless
--   from public.eq_solutions where application_ar like '%────────%';
--
-- Apply (only if every row: one_separator and lossless):
-- do $$ declare n int; begin
--   update public.eq_solutions
--      set subsequent_developments_ar = split_part(application_ar, E'\n\n────────\n', 2),
--          application_ar            = split_part(application_ar, E'\n\n────────\n', 1),
--          updated_at = now()
--    where application_ar like '%────────%'
--      and split_part(application_ar, E'\n\n────────\n', 1) || E'\n\n────────\n' ||
--          split_part(application_ar, E'\n\n────────\n', 2) = application_ar
--      and subsequent_developments_ar is null;
--   get diagnostics n = row_count;
--   if n <> 3 then raise exception 'aborted: % of 3 rows', n; end if;
-- end $$;
--
-- Guarded rollback: restores only rows still exactly as the migration left them.
-- do $$ declare n int; begin
--   update public.eq_solutions s
--      set application_ar = s.application_ar || E'\n\n────────\n' || s.subsequent_developments_ar,
--          subsequent_developments_ar = null, updated_at = now()
--    where s.subsequent_developments_ar is not null
--      and md5(s.application_ar || E'\n\n────────\n' || s.subsequent_developments_ar)
--          = (select md5(b.application_ar) from _archive.<backup_table> b where b.id = s.id);
--   get diagnostics n = row_count;
--   if n <> 3 then raise exception 'rollback aborted: % of 3 rows still match', n; end if;
-- end $$;
