-- APPLIED to production 2026-12-22 ~11:02 UTC via apply_migration (security_hide_draft_law_articles), approved by safi.
-- Makuria: hide articles/chapters/regulations of unpublished (draft) laws from visitors.
-- Policies only (ALTER POLICY: no window where a policy is missing). No data, grants or functions change.
-- Admin read stays via admin_write_* (is_admin_aal2()).
begin;
set local lock_timeout = '5s';
alter policy public_read_articles on public.articles
  using (exists (select 1 from public.laws l where l.id = articles.law_id and l.status <> 'draft'));
alter policy public_read_chapters on public.chapters
  using (exists (select 1 from public.laws l where l.id = chapters.law_id and l.status <> 'draft'));
alter policy public_read_regulations on public.regulations
  using (status <> 'draft'
         and (parent_law_id is null
              or exists (select 1 from public.laws l where l.id = regulations.parent_law_id and l.status <> 'draft')));
commit;
