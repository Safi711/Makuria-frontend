-- =====================================================================
-- DRAFT V2.1 (rev. 2, after safi's review of V2.1, 20/12/2026) — NOT APPLIED. FOR READING ONLY.
-- Design: docs/design/legal-temporal-structure.md (V2.1, after safi's final review of V2, 20/12/2026).
-- Runs ONLY on a separate Supabase test branch, after a separate approval.
-- Never on production before a passing test report (20/20) is reviewed and approved.
-- Everything is ADDITIVE: no column is dropped, renamed or retyped.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------- 1. Types ----------
do $$ begin create type public.date_precision as enum ('day','month','year','unknown');
exception when duplicate_object then null; end $$;
do $$ begin create type public.text_verification as enum
  ('gazette_verified','official_consolidated','historical_unofficial','conflicting_sources','unverified');
exception when duplicate_object then null; end $$;
do $$ begin create type public.temporal_verification as enum ('verified','partial','conflicting','unverified');
exception when duplicate_object then null; end $$;
do $$ begin create type public.publish_status as enum ('draft','approved','published','hidden');
exception when duplicate_object then null; end $$;
do $$ begin create type public.end_status as enum ('open_ended_verified','ended','unknown');
exception when duplicate_object then null; end $$;

-- ---------- 2. One strict rule for every date triple ----------
-- Never returns NULL (a CHECK whose result is NULL passes in PostgreSQL).
create or replace function public.valid_date_triple(dmin date, dmax date, p public.date_precision)
returns boolean language sql immutable as $$
  select coalesce(case p
    when 'unknown' then dmin is null and dmax is null
    when 'day'     then dmin is not null and dmax is not null and dmin = dmax
    when 'month'   then dmin is not null and dmax is not null
                        and dmin = date_trunc('month', dmin)::date
                        and dmax = (date_trunc('month', dmin) + interval '1 month - 1 day')::date
    when 'year'    then dmin is not null and dmax is not null
                        and dmin = date_trunc('year', dmin)::date
                        and dmax = (date_trunc('year', dmin) + interval '1 year - 1 day')::date
  end, false) $$;

-- ---------- 3. Law-level dates ----------
alter table public.laws
  add column if not exists enacted_min date, add column if not exists enacted_max date,
  add column if not exists enacted_precision public.date_precision not null default 'unknown',
  add column if not exists published_min date, add column if not exists published_max date,
  add column if not exists published_precision public.date_precision not null default 'unknown',
  add column if not exists effective_from_min date, add column if not exists effective_from_max date,
  add column if not exists effective_from_precision public.date_precision not null default 'unknown',
  add column if not exists effective_to_min date, add column if not exists effective_to_max date,
  add column if not exists effective_to_precision public.date_precision not null default 'unknown',
  add column if not exists end_status public.end_status not null default 'unknown',
  add column if not exists transitional_provisions_ar text,
  add column if not exists retroactivity text
    check (retroactivity in ('none_stated','explicit_retroactive','explicit_immediate','special_transitional'));
alter table public.laws
  add constraint laws_enacted_ok   check (public.valid_date_triple(enacted_min, enacted_max, enacted_precision)),
  add constraint laws_published_ok check (public.valid_date_triple(published_min, published_max, published_precision)),
  add constraint laws_from_ok      check (public.valid_date_triple(effective_from_min, effective_from_max, effective_from_precision)),
  add constraint laws_to_ok        check (public.valid_date_triple(effective_to_min, effective_to_max, effective_to_precision)),
  -- end date only when ended; "ended, date unknown" is allowed (no invented date)
  add constraint laws_end_ok       check (end_status = 'ended' or effective_to_precision = 'unknown'),
  add constraint laws_order_ok     check (effective_to_min is null or effective_from_max is null
                                          or effective_to_min > effective_from_max);
alter table public.laws
  add column if not exists enacted_resolution_id uuid,
  add column if not exists published_resolution_id uuid,
  add column if not exists effective_from_resolution_id uuid,
  add column if not exists effective_to_resolution_id uuid,
  add column if not exists temporal_verification_status public.temporal_verification not null default 'unverified';
-- laws.date_issued / date_effective / date_repealed stay untouched; nothing is copied
-- into the new fields without a source claim + resolution (sections 5–6).

-- ---------- 4. Article nature + article versions ----------
alter table public.articles
  add column if not exists norm_nature text not null default 'unclassified'
    check (norm_nature in ('criminal_substantive','criminal_procedural','civil_substantive',
                           'civil_procedural','regulatory','mixed','unclassified'));

create table if not exists public.article_versions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete restrict,
  version_no int not null,
  action text not null check (action in ('original','amended','replaced','inserted','repealed')),
  content_ar text,
  amending_law_id uuid references public.laws(id),
  amending_provision text,
  effective_from_min date, effective_from_max date,
  effective_from_precision public.date_precision not null default 'unknown',
  effective_to_min date, effective_to_max date,
  effective_to_precision public.date_precision not null default 'unknown',
  end_status public.end_status not null default 'unknown',
  open_ended_verified_on date,               -- when "still in force" was checked
  effective_from_resolution_id uuid,          -- FK added after section 6
  effective_to_resolution_id uuid,
  transitional_provisions_ar text,
  retroactivity text
    check (retroactivity in ('none_stated','explicit_retroactive','explicit_immediate','special_transitional')),
  source_references jsonb not null default '[]'::jsonb,
  text_verification_status public.text_verification not null default 'unverified',
  temporal_verification_status public.temporal_verification not null default 'unverified',
  publish_status public.publish_status not null default 'draft',
  verification_notes_ar text,
  legacy_amendment_id uuid references public.amendments(id),
  reviewed_by text, reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (article_id, version_no),
  check ((action = 'repealed') = (content_ar is null)),
  check (public.valid_date_triple(effective_from_min, effective_from_max, effective_from_precision)),
  check (public.valid_date_triple(effective_to_min, effective_to_max, effective_to_precision)),
  check (end_status = 'ended' or effective_to_precision = 'unknown'),   -- "ended, date unknown" allowed
  -- end strictly after start (no empty or reversed range; [d, d) would be empty)
  check (effective_to_min is null or effective_from_max is null or effective_to_min > effective_from_max),
  check (end_status <> 'open_ended_verified' or open_ended_verified_on is not null),
  check (publish_status <> 'published' or reviewed_by is not null),   -- reviewed is necessary, not sufficient
  -- "certain" needs BOTH precision AND scholarly verification (precise ≠ verified):
  -- start to the day + resolution; end to the day + resolution, or verified open;
  -- and temporal_verification_status = 'verified'.
  is_certain boolean generated always as (
    temporal_verification_status = 'verified'
    and effective_from_precision = 'day' and effective_from_resolution_id is not null
    and (end_status = 'open_ended_verified'
         or (end_status = 'ended' and effective_to_precision = 'day' and effective_to_resolution_id is not null))
  ) stored,
  -- half-open [from, to): the old version ends the day the new one starts
  certain_range daterange generated always as (
    case when effective_from_precision = 'day'
          and (end_status = 'open_ended_verified' or (end_status = 'ended' and effective_to_precision = 'day'))
          and effective_from_min is not null
         then daterange(effective_from_min,
                        case when end_status = 'ended' then effective_to_min end, '[)')
    end
  ) stored
);
-- No two CERTAIN and APPROVED/PUBLISHED versions of one article may overlap (enforced by the DB).
-- Drafts may conflict with each other while under review; they are never treated as approved.
alter table public.article_versions add constraint article_versions_no_overlap
  exclude using gist (article_id with =, certain_range with &&)
  where (is_certain and publish_status in ('approved','published'));
-- "verified open" is verified only up to open_ended_verified_on: lawAsOf for a later date
-- returns 'uncertain' with the note «لم يُتحقق من استمرار النفاذ بعد <date>» (test 15b).

-- ---------- 5. Date claims (every claim, with its source) ----------
create table if not exists public.legal_date_claims (
  id uuid primary key default gen_random_uuid(),
  law_id uuid references public.laws(id) on delete restrict,
  article_version_id uuid references public.article_versions(id) on delete restrict,
  date_kind text not null check (date_kind in ('enacted','published','effective_from','effective_to')),
  value_min date, value_max date,
  precision public.date_precision not null,
  source_title text not null, source_url text, source_page text,
  source_type text not null check (source_type in ('gazette','official_consolidated','historical_unofficial','secondary')),
  note_ar text,
  publish_status public.publish_status not null default 'draft',   -- investigation records are private until released
  created_at timestamptz not null default now(),
  check ((law_id is null) <> (article_version_id is null)),
  check (public.valid_date_triple(value_min, value_max, precision))
);

-- ---------- 6. Resolutions (who chose which claim, when, why) ----------
create table if not exists public.legal_date_resolutions (
  id uuid primary key default gen_random_uuid(),
  law_id uuid references public.laws(id) on delete restrict,
  article_version_id uuid references public.article_versions(id) on delete restrict,
  date_kind text not null check (date_kind in ('enacted','published','effective_from','effective_to')),
  chosen_claim_id uuid references public.legal_date_claims(id) on delete restrict,  -- null = left unresolved
  outcome text not null check (outcome in ('agreed','chosen','conflict_unresolved')),
  reviewer text not null,
  reviewed_at timestamptz not null default now(),
  reason_ar text not null,
  supersedes_id uuid references public.legal_date_resolutions(id),  -- history of successive resolutions is kept
  publish_status public.publish_status not null default 'draft',
  check ((law_id is null) <> (article_version_id is null)),
  check ((outcome = 'conflict_unresolved') = (chosen_claim_id is null))
);

-- Resolution ↔ claim must match: same target, same date kind (an enactment date can never prove entry into force).
create or replace function public.check_resolution_claim() returns trigger language plpgsql as $$
declare c record;
begin
  if new.chosen_claim_id is not null then
    select * into c from public.legal_date_claims where id = new.chosen_claim_id;
    if c.date_kind <> new.date_kind then
      raise exception 'claim % is a % date, resolution is for %', c.id, c.date_kind, new.date_kind; end if;
    if c.law_id is distinct from new.law_id or c.article_version_id is distinct from new.article_version_id then
      raise exception 'claim % belongs to another law/version', c.id; end if;
  end if;
  return new;
end $$;
create trigger ldr_claim_ok before insert or update on public.legal_date_resolutions
  for each row execute function public.check_resolution_claim();

-- Resolutions are append-only: a new decision supersedes, the old one stays (history).
create or replace function public.forbid_resolution_change() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' or new.chosen_claim_id is distinct from old.chosen_claim_id
     or new.outcome is distinct from old.outcome or new.reason_ar is distinct from old.reason_ar
     or new.date_kind is distinct from old.date_kind then
    raise exception 'resolutions are append-only; insert a new one with supersedes_id';
  end if;
  return coalesce(new, old);
end $$;
create trigger ldr_append_only before update or delete on public.legal_date_resolutions
  for each row execute function public.forbid_resolution_change();

-- A stored date must equal the resolved claim; an unresolved conflict can never yield a date.
create or replace function public.check_date_against_resolution(
  res_id uuid, kind text, tgt_law uuid, tgt_ver uuid, dmin date, dmax date, p public.date_precision)
returns void language plpgsql as $$
declare r record; c record;
begin
  if res_id is null then return; end if;
  select * into r from public.legal_date_resolutions where id = res_id;
  if r.date_kind <> kind then raise exception 'resolution % is for %, not %', res_id, r.date_kind, kind; end if;
  if r.law_id is distinct from tgt_law or r.article_version_id is distinct from tgt_ver then
    raise exception 'resolution % belongs to another law/version', res_id; end if;
  if r.outcome = 'conflict_unresolved' then
    if p <> 'unknown' then raise exception 'unresolved conflict cannot produce a date (%)', kind; end if;
    return;
  end if;
  select * into c from public.legal_date_claims where id = r.chosen_claim_id;
  if (dmin, dmax, p) is distinct from (c.value_min, c.value_max, c.precision) then
    raise exception '% date differs from the resolved claim %', kind, c.id; end if;
end $$;

create or replace function public.check_version_dates() returns trigger language plpgsql as $$
begin
  perform public.check_date_against_resolution(new.effective_from_resolution_id, 'effective_from', null, new.id,
          new.effective_from_min, new.effective_from_max, new.effective_from_precision);
  perform public.check_date_against_resolution(new.effective_to_resolution_id, 'effective_to', null, new.id,
          new.effective_to_min, new.effective_to_max, new.effective_to_precision);
  if new.temporal_verification_status = 'verified' and new.effective_from_resolution_id is null then
    raise exception 'verified start date needs a resolution'; end if;
  return new;
end $$;
create trigger av_dates_ok before insert or update on public.article_versions
  for each row execute function public.check_version_dates();

create or replace function public.check_law_dates() returns trigger language plpgsql as $$
begin
  perform public.check_date_against_resolution(new.enacted_resolution_id, 'enacted', new.id, null,
          new.enacted_min, new.enacted_max, new.enacted_precision);
  perform public.check_date_against_resolution(new.published_resolution_id, 'published', new.id, null,
          new.published_min, new.published_max, new.published_precision);
  perform public.check_date_against_resolution(new.effective_from_resolution_id, 'effective_from', new.id, null,
          new.effective_from_min, new.effective_from_max, new.effective_from_precision);
  perform public.check_date_against_resolution(new.effective_to_resolution_id, 'effective_to', new.id, null,
          new.effective_to_min, new.effective_to_max, new.effective_to_precision);
  if new.temporal_verification_status = 'verified' and new.effective_from_resolution_id is null then
    raise exception 'verified law start date needs a resolution'; end if;
  return new;
end $$;
create trigger laws_dates_ok before insert or update on public.laws
  for each row execute function public.check_law_dates();
alter table public.article_versions
  add constraint av_from_res_fk foreign key (effective_from_resolution_id) references public.legal_date_resolutions(id),
  add constraint av_to_res_fk   foreign key (effective_to_resolution_id)   references public.legal_date_resolutions(id);
alter table public.laws
  add constraint laws_enacted_res_fk   foreign key (enacted_resolution_id)        references public.legal_date_resolutions(id),
  add constraint laws_published_res_fk foreign key (published_resolution_id)      references public.legal_date_resolutions(id),
  add constraint laws_from_res_fk      foreign key (effective_from_resolution_id) references public.legal_date_resolutions(id),
  add constraint laws_to_res_fk        foreign key (effective_to_resolution_id)   references public.legal_date_resolutions(id);

-- ---------- 7. Model answers ----------
alter table public.eq_solutions
  add column if not exists law_as_of_min date, add column if not exists law_as_of_max date,
  add column if not exists law_as_of_precision public.date_precision not null default 'unknown',
  add column if not exists historical_law_ar text,
  add column if not exists subsequent_developments_ar text,
  add column if not exists verification_notes_ar text,
  add column if not exists source_references jsonb not null default '[]'::jsonb,
  add column if not exists text_verification_status public.text_verification not null default 'unverified',
  add column if not exists temporal_verification_status public.temporal_verification not null default 'unverified';
alter table public.eq_solutions
  add constraint eq_solutions_as_of_ok check (public.valid_date_triple(law_as_of_min, law_as_of_max, law_as_of_precision));
-- review_status (existing) stays the publish state of the answer.

-- Citation → version: the version must belong to the citation's article (test 20).
alter table public.eq_citations add column if not exists article_version_id uuid references public.article_versions(id);
create or replace function public.check_citation_version() returns trigger language plpgsql as $$
begin
  if new.article_version_id is not null and not exists (
       select 1 from public.article_versions v
        where v.id = new.article_version_id and v.article_id = new.article_id) then
    raise exception 'article_version % does not belong to article %', new.article_version_id, new.article_id;
  end if;
  return new;
end $$;
create trigger eq_citations_version_ok before insert or update on public.eq_citations
  for each row execute function public.check_citation_version();

-- ---------- 8. Judgments: four dates, many versions ----------
alter table public.legal_principle_events
  add column if not exists judgment_date_min date, add column if not exists judgment_date_max date,
  add column if not exists judgment_date_precision public.date_precision not null default 'unknown',
  add column if not exists publication_min date, add column if not exists publication_max date,
  add column if not exists publication_precision public.date_precision not null default 'unknown',
  add column if not exists publication_source text,
  add column if not exists interpretive_of_earlier_rule boolean not null default false;
alter table public.legal_principle_events
  add constraint lpe_judgment_ok check (public.valid_date_triple(judgment_date_min, judgment_date_max, judgment_date_precision)),
  add constraint lpe_publication_ok check (public.valid_date_triple(publication_min, publication_max, publication_precision));

create table if not exists public.principle_event_article_versions (
  event_id uuid not null references public.legal_principle_events(id) on delete cascade,
  article_version_id uuid not null references public.article_versions(id) on delete restrict,
  role text not null check (role in ('applied','interpreted','distinguished')),
  primary key (event_id, article_version_id, role)
);

alter table public.legal_principles
  add column if not exists rule_origin_min date, add column if not exists rule_origin_max date,
  add column if not exists rule_origin_precision public.date_precision not null default 'unknown',
  add column if not exists rule_origin_basis text
    check (rule_origin_basis in ('statute','earlier_precedent','custom','unknown')),
  add column if not exists rule_origin_ref text,
  add column if not exists rule_origin_note_ar text;
alter table public.legal_principles
  add constraint lp_origin_ok check (public.valid_date_triple(rule_origin_min, rule_origin_max, rule_origin_precision));
-- first_known_year is kept; never copied into rule_origin_* without verification.

-- ---------- 9. RLS (written now, tested for 5 roles: anon, authenticated, editor, admin, Abu Rannat) ----------
-- Abu Rannat reads with the user/anon client (no service_role in app/ — lib/supabase/client.ts),
-- so it sees exactly what anon/authenticated see. Test 18 checks this.
alter table public.article_versions enable row level security;
alter table public.legal_date_claims enable row level security;
alter table public.legal_date_resolutions enable row level security;
alter table public.principle_event_article_versions enable row level security;

create policy av_public_read on public.article_versions for select to anon, authenticated
  using (publish_status = 'published'
         and exists (select 1 from public.articles a join public.laws l on l.id = a.law_id
                      where a.id = article_id and l.status <> 'draft'));
create policy av_editor_all on public.article_versions for all to authenticated
  using (public.is_eq_editor() or public.is_admin_aal2())
  with check (public.is_eq_editor() or public.is_admin_aal2());

create policy ldc_public_read on public.legal_date_claims for select to anon, authenticated
  using (publish_status = 'published'
         and (exists (select 1 from public.laws l where l.id = law_id and l.status <> 'draft')
              or exists (select 1 from public.article_versions v where v.id = article_version_id
                          and v.publish_status = 'published')));
create policy ldc_editor_all on public.legal_date_claims for all to authenticated
  using (public.is_eq_editor() or public.is_admin_aal2())
  with check (public.is_eq_editor() or public.is_admin_aal2());

create policy ldr_public_read on public.legal_date_resolutions for select to anon, authenticated
  using (publish_status = 'published'
         and (exists (select 1 from public.laws l where l.id = law_id and l.status <> 'draft')
              or exists (select 1 from public.article_versions v where v.id = article_version_id
                          and v.publish_status = 'published')));
create policy ldr_editor_all on public.legal_date_resolutions for all to authenticated
  using (public.is_eq_editor() or public.is_admin_aal2())
  with check (public.is_eq_editor() or public.is_admin_aal2());

create policy peav_public_read on public.principle_event_article_versions for select to anon, authenticated
  using (exists (select 1 from public.legal_principle_events e where e.id = event_id and e.review_status = 'published')
         and exists (select 1 from public.article_versions v where v.id = article_version_id and v.publish_status = 'published'));
create policy peav_editor_all on public.principle_event_article_versions for all to authenticated
  using (public.is_eq_editor() or public.is_admin_aal2())
  with check (public.is_eq_editor() or public.is_admin_aal2());
-- Permissive policies are OR-ed, so an editor signed in would see drafts through the TABLES.
-- Public Abu Rannat therefore never reads the tables directly: it reads ONLY these views, whose
-- own WHERE excludes everything not published, whatever the caller's role (test 18b: editor session).
create view public.pub_article_versions with (security_invoker = true) as
  select v.* from public.article_versions v
    join public.articles a on a.id = v.article_id join public.laws l on l.id = a.law_id
   where v.publish_status = 'published' and l.status <> 'draft';
create view public.pub_legal_date_claims with (security_invoker = true) as
  select c.* from public.legal_date_claims c
   where c.publish_status = 'published'
     and (exists (select 1 from public.laws l where l.id = c.law_id and l.status <> 'draft')
          or exists (select 1 from public.pub_article_versions v where v.id = c.article_version_id));
create view public.pub_legal_date_resolutions with (security_invoker = true) as
  select r.* from public.legal_date_resolutions r
   where r.publish_status = 'published'
     and (exists (select 1 from public.laws l where l.id = r.law_id and l.status <> 'draft')
          or exists (select 1 from public.pub_article_versions v where v.id = r.article_version_id));
grant select on public.pub_article_versions, public.pub_legal_date_claims, public.pub_legal_date_resolutions
  to anon, authenticated;
-- F1 (Supabase test branch 20/12): the pub_* views are security_invoker, so the caller also needs SELECT on
-- the underlying tables. Production's default ACL for postgres-owned tables in public gives anon nothing,
-- so without these grants public Abu Rannat gets "permission denied" (fails closed, but broken).
-- RLS above still limits the rows; anon gets SELECT only, never write.
grant select on public.article_versions, public.legal_date_claims, public.legal_date_resolutions,
  public.principle_event_article_versions to anon;
-- articles uses column-level SELECT grants in production: the new column must be granted explicitly.
grant select (norm_nature) on public.articles to anon, authenticated;
-- Code rule (enforced by a test): lib/ code for public Abu Rannat may reference only pub_* for these data.

-- Note (12-15 lesson): anon must be granted EXECUTE on any function a public policy calls,
-- or the policy errors for anon. Public policies above call no editor function.

-- =====================================================================
-- 10. Footnote migration for Q35 / Q61 / Q66 — explicit ids, one transaction
-- =====================================================================
create table if not exists _archive.footnote_migration_log (
  batch_id text not null default 'footnotes-2026-12',
  attempt_id uuid primary key default gen_random_uuid(),
  -- F2 (test branch 20/12): solution_id was the primary key, so a migration could not be re-run after a
  -- rollback (duplicate key). Now one row per attempt; at most one OPEN attempt per solution (index below).
  solution_id uuid not null,
  md5_before text not null,          -- md5(application_ar) as approved on 20/12
  md5_after_application text,
  md5_after_subsequent text,
  updated_at_after timestamptz,
  migrated_at timestamptz,
  rolled_back_at timestamptz
);
create unique index if not exists footnote_migration_log_one_open
  on _archive.footnote_migration_log (solution_id) where rolled_back_at is null;

-- DRY RUN (changes nothing):
-- select id, md5(application_ar) as md5_now,
--        (length(application_ar) - length(replace(application_ar, E'\n\n────────\n', ''))) / length(E'\n\n────────\n') as separators,
--        subsequent_developments_ar is null as target_empty
--   from public.eq_solutions
--  where id in ('682ad532-aebc-4920-8808-a523fc958275',
--               'c0b195fd-4aba-4fdd-a715-4ddaed9da888',
--               '4a5d4ba3-9b56-4717-8a03-8e1b56106a02');

-- APPLY (one DO block = one transaction; any failure aborts all three):
-- do $$
-- declare r record; sep constant text := E'\n\n────────\n'; a text; b text; n int := 0;
--   -- ACTUAL md5(application_ar) read from production 20/12/2026 (rows as entered 02:42:06.871859 UTC
--   -- with safi's approval). If any row changes before migration, the migration aborts.
--   expected jsonb := '{"682ad532-aebc-4920-8808-a523fc958275": "8f2016dbc3b963abd71ccc093e87fcb2",
--                       "c0b195fd-4aba-4fdd-a715-4ddaed9da888": "1008851ec35ab87f94c19b17c1ffde4c",
--                       "4a5d4ba3-9b56-4717-8a03-8e1b56106a02": "367b43bf5f0451035d6c09fa3836b231"}';
-- begin
--   for r in select id, application_ar, subsequent_developments_ar from public.eq_solutions
--             where id::text in (select jsonb_object_keys(expected)) for update loop
--     if md5(r.application_ar) <> expected->>(r.id::text) then raise exception '% md5 mismatch', r.id; end if;
--     if (length(r.application_ar) - length(replace(r.application_ar, sep, ''))) / length(sep) <> 1
--       then raise exception '% must contain exactly one separator', r.id; end if;
--     if r.subsequent_developments_ar is not null then raise exception '% target not empty', r.id; end if;
--     a := split_part(r.application_ar, sep, 1); b := split_part(r.application_ar, sep, 2);
--     if a || sep || b <> r.application_ar then raise exception '% split is lossy', r.id; end if;
--     update public.eq_solutions set application_ar = a, subsequent_developments_ar = b, updated_at = now()
--      where id = r.id;
--     insert into _archive.footnote_migration_log
--       (solution_id, md5_before, md5_after_application, md5_after_subsequent, updated_at_after, migrated_at)
--     select id, md5(r.application_ar), md5(application_ar), md5(subsequent_developments_ar), updated_at, now()
--       from public.eq_solutions where id = r.id;
--     n := n + 1;
--   end loop;
--   if n <> 3 then raise exception 'aborted: % of 3 named rows found', n; end if;
-- end $$;

-- GUARDED ROLLBACK (named rows only; post-migration md5 AND updated_at must still match the log):
-- do $$
-- declare n int; sep constant text := E'\n\n────────\n';
-- begin
--   update public.eq_solutions s
--      set application_ar = s.application_ar || sep || s.subsequent_developments_ar,
--          subsequent_developments_ar = null, updated_at = now()
--     from _archive.footnote_migration_log m
--    where m.solution_id = s.id
--      and s.id in ('682ad532-aebc-4920-8808-a523fc958275',
--                   'c0b195fd-4aba-4fdd-a715-4ddaed9da888',
--                   '4a5d4ba3-9b56-4717-8a03-8e1b56106a02')
--      and m.batch_id = 'footnotes-2026-12'
--      and m.rolled_back_at is null
--      and md5(s.application_ar) = m.md5_after_application
--      and md5(s.subsequent_developments_ar) = m.md5_after_subsequent
--      and s.updated_at = m.updated_at_after
--      and md5(s.application_ar || sep || s.subsequent_developments_ar) = m.md5_before;
--   get diagnostics n = row_count;
--   if n <> 3 then raise exception 'rollback aborted: % of 3 rows unchanged since migration', n; end if;
--   update _archive.footnote_migration_log set rolled_back_at = now()
--    where batch_id = 'footnotes-2026-12' and rolled_back_at is null;
-- updated_at: every UPDATE on eq_solutions passes trigger eq_solutions_touch (sets now()),
-- checked on production 20/12/2026; the test branch re-checks it (test 19b).
-- end $$;
