-- Replica of the production tables the temporal design touches (column definitions, checks,
-- RLS policies, helper functions and triggers copied from production catalog 20/12/2026).
-- Tables outside scope are minimal stubs so foreign keys resolve.
create extension if not exists unaccent with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;
create or replace function public.normalize_arabic(input_text text) returns text language sql immutable
 set search_path to 'public','extensions','pg_temp' as $f$
  select unaccent(regexp_replace(regexp_replace(regexp_replace(coalesce(input_text,''),'ـ','','g'),'[أإآ]','ا','g'),'[ىي]','ي','g')) $f$;
create or replace function public.uuid_generate_v4() returns uuid language sql as 'select extensions.uuid_generate_v4()';

-- stubs
create table public.admin_users (user_id uuid primary key);
create table public.eq_editors (user_id uuid primary key);
create table public.categories (id uuid primary key default gen_random_uuid());
create table public.chapters (id uuid primary key default gen_random_uuid());
create table public.source_extractions (id uuid primary key default gen_random_uuid());
create table public.cases (id uuid primary key default gen_random_uuid());
create table public.eq_papers (id uuid primary key default gen_random_uuid(), status text not null default 'published');
create table public.eq_questions (id uuid primary key default gen_random_uuid(), paper_id uuid references public.eq_papers(id));

create or replace function public.is_admin_aal2() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from public.admin_users where user_id = auth.uid()) and coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $f$;
create or replace function public.is_eq_editor() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from public.eq_editors where user_id = auth.uid()) $f$;
create or replace function public.eq_touch_updated_at() returns trigger language plpgsql set search_path to 'public' as $f$ begin new.updated_at = now(); return new; end; $f$;
create or replace function public.update_updated_at_column() returns trigger language plpgsql set search_path to 'public','pg_temp' as $f$ begin new.updated_at = now(); return new; end; $f$;

create table public.laws (id uuid default uuid_generate_v4() not null, title_ar text not null, title_en text, short_name_ar text, slug text not null, law_number text, year_issued integer not null, date_issued date, date_effective date, date_repealed date, category_id uuid, status text default 'active'::text not null, priority text default 'medium'::text, preamble_ar text, summary_ar text, full_text_ar text, pdf_url text, pdf_url_en text, source_url text, issuing_authority text, total_articles integer, total_chapters integer, replaces_law_id uuid, replaced_by_law_id uuid, tags text[] default '{}'::text[], metadata jsonb default '{}'::jsonb, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), created_by uuid, verified boolean default false, view_count integer default 0);
create table public.articles (id uuid default uuid_generate_v4() not null, law_id uuid not null, chapter_id uuid, article_number text not null, article_number_int integer, display_order integer default 0, title_ar text, content_ar text not null, content_en text, status text default 'active'::text, explanation_ar text, editor_notes text, keywords text[] default '{}'::text[], metadata jsonb default '{}'::jsonb, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), verified boolean default false, view_count integer default 0, content_source_ar text, content_normalized_ar text, source_extraction_id uuid, normalized_at timestamp with time zone, normalized_rules text[], source_page_from integer, source_page_to integer, legal_status text default 'in_force'::text not null, status_effective_date date, status_source text, status_note_ar text, status_verified boolean default false not null);
create table public.amendments (id uuid default uuid_generate_v4() not null, article_id uuid, law_id uuid, amendment_number text, amendment_year integer, amendment_date date, amendment_type text, old_text_ar text, new_text_ar text, reason_ar text, source_document text, metadata jsonb default '{}'::jsonb, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now());
create table public.eq_solutions (id uuid default gen_random_uuid() not null, question_id uuid not null, kind text default 'makuria'::text not null, review_status text default 'draft'::text not null, issue_ar text, rules_ar text, application_ar text, conclusion_ar text, author_name text, external_source text, permission_note text, reviewed_by uuid, reviewed_at timestamp with time zone, created_by uuid default auth.uid(), created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table public.eq_citations (id uuid default gen_random_uuid() not null, solution_id uuid not null, article_id uuid, law_slug text, article_label text, note_ar text, "position" integer default 0 not null);
create table public.legal_principles (id uuid default uuid_generate_v4() not null, title_ar text not null, title_en text, slug text not null, summary_ar text, summary_en text, category text not null, first_known_year integer, current_status text, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now(), review_status text default 'draft'::text, reviewed_by text, reviewed_at timestamp with time zone, abu_rannat_reliance text default 'allowed'::text not null);
create table public.legal_principle_events (id uuid default uuid_generate_v4() not null, principle_id uuid, case_id uuid, event_year integer not null, court_name text, case_name text, citation text, event_type text not null, holding_summary text, key_quote text, related_law_id uuid, related_article text, authority_status text, display_order integer, review_status text default 'draft'::text, created_at timestamp with time zone default now(), updated_at timestamp with time zone default now());

alter table amendments add constraint amendments_amendment_type_check CHECK ((amendment_type = ANY (ARRAY['addition'::text, 'deletion'::text, 'modification'::text, 'replacement'::text])));
alter table laws add constraint laws_pkey PRIMARY KEY (id);
alter table articles add constraint articles_pkey PRIMARY KEY (id);
alter table amendments add constraint amendments_pkey PRIMARY KEY (id);
alter table eq_solutions add constraint eq_solutions_pkey PRIMARY KEY (id);
alter table eq_citations add constraint eq_citations_pkey PRIMARY KEY (id);
alter table legal_principles add constraint legal_principles_pkey PRIMARY KEY (id);
alter table legal_principle_events add constraint legal_principle_events_pkey PRIMARY KEY (id);
alter table amendments add constraint amendments_law_id_fkey FOREIGN KEY (law_id) REFERENCES laws(id) ON DELETE CASCADE;
alter table amendments add constraint amendments_article_id_fkey FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;
alter table articles add constraint articles_legal_status_check CHECK ((legal_status = ANY (ARRAY['in_force'::text, 'repealed'::text, 'amended'::text, 'disputed'::text, 'not_yet_in_force'::text, 'unknown'::text])));
alter table articles add constraint articles_source_extraction_fk FOREIGN KEY (source_extraction_id) REFERENCES source_extractions(id);
alter table articles add constraint articles_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE SET NULL;
alter table articles add constraint articles_law_id_article_number_key UNIQUE (law_id, article_number);
alter table articles add constraint articles_law_id_fkey FOREIGN KEY (law_id) REFERENCES laws(id) ON DELETE CASCADE;
alter table eq_citations add constraint eq_citations_solution_id_fkey FOREIGN KEY (solution_id) REFERENCES eq_solutions(id) ON DELETE CASCADE;
alter table eq_citations add constraint eq_citations_article_id_fkey FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL;
alter table eq_solutions add constraint eq_solutions_kind_check CHECK ((kind = ANY (ARRAY['official'::text, 'makuria'::text, 'external'::text])));
alter table eq_solutions add constraint eq_solutions_external_attribution CHECK (((kind <> 'external'::text) OR (review_status <> 'published'::text) OR ((external_source IS NOT NULL) AND (permission_note IS NOT NULL))));
alter table eq_solutions add constraint eq_solutions_published_reviewed CHECK (((review_status <> 'published'::text) OR (reviewed_at IS NOT NULL)));
alter table eq_solutions add constraint eq_solutions_question_id_fkey FOREIGN KEY (question_id) REFERENCES eq_questions(id) ON DELETE CASCADE;
alter table eq_solutions add constraint eq_solutions_review_status_check CHECK ((review_status = ANY (ARRAY['draft'::text, 'in_review'::text, 'published'::text])));
alter table laws add constraint laws_replaced_by_law_id_fkey FOREIGN KEY (replaced_by_law_id) REFERENCES laws(id) ON DELETE SET NULL;
alter table laws add constraint laws_replaces_law_id_fkey FOREIGN KEY (replaces_law_id) REFERENCES laws(id) ON DELETE SET NULL;
alter table laws add constraint laws_category_id_fkey FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;
alter table laws add constraint laws_slug_key UNIQUE (slug);
alter table laws add constraint laws_status_check CHECK ((status = ANY (ARRAY['active'::text, 'amended'::text, 'repealed'::text, 'draft'::text, 'reference'::text])));
alter table laws add constraint laws_priority_check CHECK ((priority = ANY (ARRAY['high'::text, 'medium'::text, 'low'::text])));
alter table legal_principle_events add constraint legal_principle_events_event_type_check CHECK ((event_type = ANY (ARRAY['origin'::text, 'expanded'::text, 'limited'::text, 'distinguished'::text, 'overruled'::text, 'reaffirmed'::text, 'modern_application'::text, 'dissent'::text])));
alter table legal_principle_events add constraint legal_principle_events_principle_id_fkey FOREIGN KEY (principle_id) REFERENCES legal_principles(id) ON DELETE CASCADE;
alter table legal_principle_events add constraint legal_principle_events_related_law_id_fkey FOREIGN KEY (related_law_id) REFERENCES laws(id) ON DELETE SET NULL;
alter table legal_principle_events add constraint legal_principle_events_review_status_check CHECK ((review_status = ANY (ARRAY['draft'::text, 'under_review'::text, 'verified'::text, 'published'::text, 'needs_update'::text])));
alter table legal_principle_events add constraint legal_principle_events_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE SET NULL;
alter table legal_principles add constraint legal_principles_slug_key UNIQUE (slug);
alter table legal_principles add constraint legal_principles_abu_rannat_reliance_check CHECK ((abu_rannat_reliance = ANY (ARRAY['allowed'::text, 'excluded'::text])));
alter table legal_principles add constraint legal_principles_review_status_check CHECK ((review_status = ANY (ARRAY['draft'::text, 'under_review'::text, 'verified'::text, 'published'::text, 'needs_update'::text])));

create trigger eq_solutions_touch before update on public.eq_solutions for each row execute function eq_touch_updated_at();
create trigger trg_laws_updated_at before update on public.laws for each row execute function update_updated_at_column();
create trigger trg_articles_updated_at before update on public.articles for each row execute function update_updated_at_column();

alter table laws enable row level security; alter table articles enable row level security; alter table amendments enable row level security;
alter table eq_solutions enable row level security; alter table eq_citations enable row level security;
alter table legal_principles enable row level security; alter table legal_principle_events enable row level security;
alter table eq_papers enable row level security; alter table eq_questions enable row level security;
create policy eqp_read on public.eq_papers for select to public using (true);
create policy eqq_read on public.eq_questions for select to public using (true);
create policy "Public read amendments" on public.amendments as PERMISSIVE for SELECT to public using (true);
create policy admin_write_amendments on public.amendments as PERMISSIVE for ALL to authenticated using (is_admin_aal2()) with check (is_admin_aal2());
create policy admin_write_articles on public.articles as PERMISSIVE for ALL to authenticated using (is_admin_aal2()) with check (is_admin_aal2());
create policy public_read_articles on public.articles as PERMISSIVE for SELECT to anon,authenticated using (true);
create policy eq_citations_write on public.eq_citations as PERMISSIVE for ALL to public using (is_eq_editor()) with check (is_eq_editor());
create policy eq_citations_read on public.eq_citations as PERMISSIVE for SELECT to public using ((is_eq_editor() OR (EXISTS ( SELECT 1 FROM ((eq_solutions s JOIN eq_questions q ON ((q.id = s.question_id))) JOIN eq_papers p ON ((p.id = q.paper_id))) WHERE ((s.id = eq_citations.solution_id) AND (s.review_status = 'published'::text) AND (p.status = 'published'::text))))));
create policy eq_solutions_read on public.eq_solutions as PERMISSIVE for SELECT to public using ((is_eq_editor() OR ((review_status = 'published'::text) AND (EXISTS ( SELECT 1 FROM (eq_questions q JOIN eq_papers p ON ((p.id = q.paper_id))) WHERE ((q.id = eq_solutions.question_id) AND (p.status = 'published'::text)))))));
create policy eq_solutions_write on public.eq_solutions as PERMISSIVE for ALL to public using (is_eq_editor()) with check (is_eq_editor());
create policy admin_write_laws on public.laws as PERMISSIVE for ALL to authenticated using (is_admin_aal2()) with check (is_admin_aal2());
create policy public_read_laws on public.laws as PERMISSIVE for SELECT to anon,authenticated using ((status <> 'draft'::text));
create policy public_read_published_principle_events on public.legal_principle_events as PERMISSIVE for SELECT to anon,authenticated using ((review_status = 'published'::text));
create policy admin_write_legal_principle_events on public.legal_principle_events as PERMISSIVE for ALL to authenticated using (is_admin_aal2()) with check (is_admin_aal2());
create policy admin_write_legal_principles on public.legal_principles as PERMISSIVE for ALL to authenticated using (is_admin_aal2()) with check (is_admin_aal2());
create policy public_read_published_principles on public.legal_principles as PERMISSIVE for SELECT to anon,authenticated using ((review_status = 'published'::text));
create schema if not exists _archive;
