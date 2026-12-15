-- PR 156 review (Safi, 15 Dec 2026):
-- 1) RLS: anon could not read at all (policy called is_admin_aal2, which anon may not execute).
--    Split: everyone reads ACTIVE rows; editors read all; only editors write.
-- 2) related: linked but different concepts, never matched as the same concept.
alter table public.legal_terms add column if not exists related text[] not null default '{}';
drop policy if exists public_read_active_legal_terms on public.legal_terms;
drop policy if exists editors_write_legal_terms on public.legal_terms;
create policy read_active_legal_terms on public.legal_terms for select to anon, authenticated using (status = 'active');
create policy editors_read_all_legal_terms on public.legal_terms for select to authenticated using (is_eq_editor() or is_admin_aal2());
create policy editors_insert_legal_terms on public.legal_terms for insert to authenticated with check (is_eq_editor() or is_admin_aal2());
create policy editors_update_legal_terms on public.legal_terms for update to authenticated using (is_eq_editor() or is_admin_aal2()) with check (is_eq_editor() or is_admin_aal2());
create policy editors_delete_legal_terms on public.legal_terms for delete to authenticated using (is_eq_editor() or is_admin_aal2());
revoke insert, update, delete on public.legal_terms from anon;
update public.legal_terms set forms=array[$t$العقارات$t$,$t$عقار$t$,$t$عقارات$t$,$t$عقاري$t$,$t$العقاري$t$,$t$عقارية$t$,$t$العقارية$t$]::text[], synonyms=array[]::text[], related=array[]::text[], updated_at=now() where term_ar=$t$العقار$t$;
update public.legal_terms set forms=array[$t$رهن$t$,$t$الرهون$t$]::text[], synonyms=array[]::text[], related=array[$t$المرهون$t$,$t$الراهن$t$,$t$المرتهن$t$,$t$الرهن العقاري$t$,$t$الرهن التأميني$t$]::text[], updated_at=now() where term_ar=$t$الرهن$t$;
update public.legal_terms set forms=array[$t$هبة$t$,$t$الهبات$t$]::text[], synonyms=array[]::text[], related=array[$t$الواهب$t$,$t$الموهوب$t$,$t$الموهوب له$t$]::text[], updated_at=now() where term_ar=$t$الهبة$t$;
update public.legal_terms set forms=array[$t$إيجار$t$]::text[], synonyms=array[$t$الإجارة$t$,$t$إجارة$t$]::text[], related=array[$t$المؤجر$t$,$t$المستأجر$t$,$t$الأجرة$t$,$t$عقد الإيجار$t$]::text[], updated_at=now() where term_ar=$t$الإيجار$t$;
update public.legal_terms set forms=array[$t$تقادم$t$,$t$بالتقادم$t$]::text[], synonyms=array[]::text[], related=array[$t$تقادم الدعوى$t$,$t$التقادم المسقط$t$,$t$التقادم المكسب$t$]::text[], updated_at=now() where term_ar=$t$التقادم$t$;
update public.legal_terms set forms=array[$t$حصانة$t$,$t$الحصانات$t$,$t$حصانات$t$]::text[], synonyms=array[]::text[], related=array[$t$الحصانة القضائية$t$]::text[], updated_at=now() where term_ar=$t$الحصانة$t$;
update public.legal_terms set forms=array[$t$اختصاص$t$,$t$الاختصاصات$t$,$t$باختصاص$t$]::text[], synonyms=array[]::text[], related=array[$t$اختصاص المحكمة$t$,$t$عدم الاختصاص$t$]::text[], updated_at=now() where term_ar=$t$الاختصاص$t$;
update public.legal_terms set forms=array[$t$رجعية$t$]::text[], synonyms=array[$t$الأثر الرجعي$t$,$t$بأثر رجعي$t$]::text[], related=array[$t$عدم رجعية القانون$t$]::text[], updated_at=now() where term_ar=$t$الرجعية$t$;
update public.legal_terms set forms=array[$t$بيع$t$,$t$بيعها$t$,$t$وبيعها$t$,$t$بيوع$t$]::text[], synonyms=array[]::text[], related=array[$t$المبيع$t$,$t$البائع$t$]::text[], updated_at=now() where term_ar=$t$البيع$t$;
update public.legal_terms set forms=array[$t$فسخ$t$]::text[], synonyms=array[]::text[], related=array[$t$الانفساخ$t$,$t$انفساخ$t$]::text[], updated_at=now() where term_ar=$t$الفسخ$t$;
update public.legal_terms set forms=array[$t$تعويض$t$,$t$التعويضات$t$,$t$تعويضات$t$]::text[], synonyms=array[]::text[], related=array[]::text[], updated_at=now() where term_ar=$t$التعويض$t$;
update public.legal_terms set forms=array[$t$شفعة$t$]::text[], synonyms=array[]::text[], related=array[$t$الشفيع$t$]::text[], updated_at=now() where term_ar=$t$الشفعة$t$;
update public.legal_terms set forms=array[$t$وكالة$t$]::text[], synonyms=array[]::text[], related=array[$t$الوكيل$t$,$t$الموكل$t$]::text[], updated_at=now() where term_ar=$t$الوكالة$t$;
update public.legal_terms set forms=array[$t$حيازة$t$]::text[], synonyms=array[]::text[], related=array[$t$الحائز$t$]::text[], updated_at=now() where term_ar=$t$الحيازة$t$;
update public.legal_terms set forms=array[$t$دية$t$,$t$الديات$t$]::text[], synonyms=array[]::text[], related=array[]::text[], updated_at=now() where term_ar=$t$الدية$t$;
update public.legal_terms set forms=array[$t$قتل$t$]::text[], synonyms=array[]::text[], related=array[]::text[], updated_at=now() where term_ar=$t$القتل$t$;
update public.legal_terms set forms=array[$t$ضرر$t$,$t$الأضرار$t$,$t$أضرار$t$]::text[], synonyms=array[]::text[], related=array[$t$الضار$t$,$t$الإضرار$t$]::text[], updated_at=now() where term_ar=$t$الضرر$t$;
update public.legal_terms set forms=array[$t$مسؤولية$t$,$t$المسئولية$t$,$t$مسئولية$t$]::text[], synonyms=array[]::text[], related=array[$t$المسؤول$t$,$t$المسئول$t$]::text[], updated_at=now() where term_ar=$t$المسؤولية$t$;
update public.legal_terms set forms=array[$t$رقابة$t$]::text[], synonyms=array[]::text[], related=array[$t$الرقيب$t$,$t$متولي الرقابة$t$]::text[], updated_at=now() where term_ar=$t$الرقابة$t$;
