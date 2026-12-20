-- DRAFT ONLY — NOT APPLIED. Design for review (docs/design/legal-temporal-structure.md).
-- Do not run until safi approves the design.

create table if not exists public.article_versions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  version_no int not null,
  content_ar text not null,
  effective_from date,
  effective_to date,
  amended_by uuid,              -- amendment record, when available
  source_references jsonb not null default '[]'::jsonb,
  verification_status text not null default 'unverified'
    check (verification_status in ('gazette_verified','official_consolidated','historical_unofficial','date_unverified','unverified')),
  verification_notes_ar text,
  created_at timestamptz not null default now(),
  unique (article_id, version_no),
  check (effective_to is null or effective_from is null or effective_to > effective_from)
);
-- No overlapping in-force periods for one article:
-- create extension if not exists btree_gist;
-- alter table public.article_versions add constraint article_versions_no_overlap
--   exclude using gist (article_id with =, daterange(effective_from, effective_to) with &&);

alter table public.eq_solutions
  add column if not exists law_as_of_date date,
  add column if not exists historical_law_ar text,
  add column if not exists subsequent_developments_ar text,
  add column if not exists verification_notes_ar text,
  add column if not exists source_references jsonb not null default '[]'::jsonb,
  add column if not exists verification_status text;

alter table public.legal_principle_events
  add column if not exists law_in_force_ref uuid references public.article_versions(id);

-- RLS: article_versions readable by anon only where the parent article is public (mirror articles policy).
