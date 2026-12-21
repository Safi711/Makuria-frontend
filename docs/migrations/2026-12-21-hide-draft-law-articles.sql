-- PENDING: not applied to production. Apply only with safi's explicit approval (backup + tested rollback).
-- Makuria: hide articles/chapters/regulations of unpublished (draft) laws from visitors.
-- Policies only. No data, grants or functions change. Admin read stays via admin_write_* (is_admin_aal2()).
begin;
set local lock_timeout = '5s';

drop policy if exists public_read_articles on public.articles;
create policy public_read_articles on public.articles
  for select to anon, authenticated
  using (exists (select 1 from public.laws l where l.id = articles.law_id and l.status <> 'draft'));

drop policy if exists public_read_chapters on public.chapters;
create policy public_read_chapters on public.chapters
  for select to anon, authenticated
  using (exists (select 1 from public.laws l where l.id = chapters.law_id and l.status <> 'draft'));

drop policy if exists public_read_regulations on public.regulations;
create policy public_read_regulations on public.regulations
  for select to anon, authenticated
  using (status <> 'draft'
         and (parent_law_id is null
              or exists (select 1 from public.laws l where l.id = regulations.parent_law_id and l.status <> 'draft')));

commit;
