-- mirror production grants on replicated tables (prod catalog 20/12)
grant all on public.laws, public.amendments, public.legal_principles, public.legal_principle_events to anon, authenticated, service_role;
revoke select on public.articles from anon, authenticated;
grant insert, update, delete, truncate, references, trigger on public.articles to anon, authenticated;
grant all on public.articles to service_role;
grant select (article_number,article_number_int,chapter_id,content_ar,content_en,content_normalized_ar,content_source_ar,created_at,display_order,editor_notes,explanation_ar,id,keywords,law_id,legal_status,metadata,normalized_at,normalized_rules,source_extraction_id,source_page_from,source_page_to,status,status_effective_date,status_note_ar,status_source,status_verified,title_ar,updated_at,verified,view_count) on public.articles to anon;
grant select (article_number,article_number_int,chapter_id,content_ar,content_en,content_normalized_ar,content_source_ar,created_at,display_order,explanation_ar,id,keywords,law_id,legal_status,metadata,normalized_at,normalized_rules,source_extraction_id,source_page_from,source_page_to,status,status_effective_date,status_note_ar,status_source,status_verified,title_ar,updated_at,verified,view_count) on public.articles to authenticated;
grant all on public.eq_solutions, public.eq_citations to authenticated, service_role;
grant select on public.eq_solutions, public.eq_citations to anon;
grant select on public.eq_papers, public.eq_questions to anon, authenticated, service_role;
revoke all on public.admin_users, public.eq_editors from anon, authenticated;
