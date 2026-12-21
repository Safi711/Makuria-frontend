-- Restores the exact policies that existed before fix.sql (backup taken 2026-12-21).
begin;
drop policy if exists public_read_articles on public.articles;
create policy public_read_articles on public.articles for select to anon, authenticated using (true);
drop policy if exists public_read_chapters on public.chapters;
create policy public_read_chapters on public.chapters for select to anon, authenticated using (true);
drop policy if exists public_read_regulations on public.regulations;
create policy public_read_regulations on public.regulations for select to anon, authenticated using (true);
commit;
