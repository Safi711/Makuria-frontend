-- Restores the exact policy expressions that existed before fix.sql (backup 2026-12-21: all three were USING (true)).
begin;
set local lock_timeout = '5s';
alter policy public_read_articles on public.articles using (true);
alter policy public_read_chapters on public.chapters using (true);
alter policy public_read_regulations on public.regulations using (true);
commit;
