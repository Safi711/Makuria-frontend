\set ON_ERROR_STOP 1
\pset pager off
-- ===================== harness =====================
create table public._t_results (seq serial primary key, test text, expected text, actual text, evidence text);
create or replace function public._t(p_test text, p_expected text, p_sql text) returns text language plpgsql as $$
declare msg text;
begin
  begin
    execute p_sql;
    insert into public._t_results(test, expected, actual, evidence) values (p_test, p_expected, 'accepted', left(p_sql, 300));
    return 'accepted';
  exception when others then
    msg := sqlerrm;
    insert into public._t_results(test, expected, actual, evidence) values (p_test, p_expected, 'rejected', msg);
    return 'rejected: ' || msg;
  end;
end $$;
-- run as a role with JWT claims; result = 'rows=N' or 'rejected'
create or replace function public._t_as(p_test text, p_expected text, p_role text, p_claims text, p_sql text) returns text
language plpgsql as $$
declare msg text; n int; r text;
begin
  begin
    perform set_config('request.jwt.claims', p_claims, true);
    execute 'set local role ' || p_role;
    execute p_sql;
    get diagnostics n = row_count;
    execute 'reset role';
    r := 'rows=' || n;
  exception when others then
    msg := sqlerrm; r := 'rejected';
    execute 'reset role';
    insert into public._t_results(test, expected, actual, evidence) values (p_test, p_expected, r, p_role || ': ' || msg);
    return r || ': ' || msg;
  end;
  insert into public._t_results(test, expected, actual, evidence) values (p_test, p_expected, r, p_role || ': ' || left(p_sql, 200));
  return r;
end $$;

-- ===================== workflow helpers (database owner, auth.uid() null) =====================
create or replace function public._t_approve_publish(tbl text, rid uuid) returns void language plpgsql as $$
begin
  if tbl = 'legal_date_resolutions' then
    execute 'update public.legal_date_resolutions set publish_status = ''approved'' where id = $1' using rid;
  else
    execute format('update public.%I set publish_status = ''approved'', reviewed_by = ''مراجع اختباري'', reviewed_at = now() where id = $1', tbl) using rid;
  end if;
  execute format('update public.%I set publish_status = ''published'' where id = $1', tbl) using rid;
end $$;
create or replace function public._t_claim_res(v uuid, kind text, d date) returns uuid language plpgsql as $$
declare c uuid; r uuid;
begin
  insert into public.legal_date_claims(article_version_id, date_kind, value_min, value_max, precision, source_title, source_type, recorded_by)
    values (v, kind, d, d, 'day', 'مصدر اختباري', 'gazette', 'محرر اختباري') returning id into c;
  insert into public.legal_date_resolutions(article_version_id, date_kind, chosen_claim_id, outcome, reviewer, reason_ar)
    values (v, kind, c, 'agreed', 'مراجع اختباري', 'اختبار') returning id into r;
  perform public._t_approve_publish('legal_date_claims', c);
  perform public._t_approve_publish('legal_date_resolutions', r);
  return r;
end $$;
-- make a DRAFT version certain (dates + claims + resolutions), then approve + publish it
create or replace function public._t_certain(v uuid, dfrom date, dto date, verified_on date, publish boolean default true)
returns void language plpgsql as $$
declare r1 uuid; r2 uuid;
begin
  r1 := public._t_claim_res(v, 'effective_from', dfrom);
  if dto is not null then r2 := public._t_claim_res(v, 'effective_to', dto); end if;
  update public.article_versions set
    effective_from_min = dfrom, effective_from_max = dfrom, effective_from_precision = 'day', effective_from_resolution_id = r1,
    effective_to_min = dto, effective_to_max = dto,
    effective_to_precision = case when dto is null then 'unknown' else 'day' end::public.date_precision,
    effective_to_resolution_id = r2,
    end_status = case when dto is null then 'open_ended_verified' else 'ended' end::public.end_status,
    open_ended_verified_on = case when dto is null then verified_on end,
    open_ended_source = case when dto is null then 'مصدر اختباري لاستمرار النفاذ' end,
    open_ended_verified_by = case when dto is null then 'مراجع اختباري' end,
    temporal_verification_status = 'verified'
  where id = v;
  if publish then perform public._t_approve_publish('article_versions', v); end if;
end $$;

-- reference lawAsOf for the tests (NOT the Abu Rannat engine); reads under the caller's RLS
create or replace function public._t_law_as_of(p_article uuid, d date)
returns table(result text, version_ids uuid[], basis text, comparison_text text, note text)
language plpgsql stable as $$
declare v record; n_total int; cand uuid[];
begin
  select count(*) into n_total from public.article_versions where article_id = p_article and publish_status in ('approved','published');
  if n_total = 0 then
    return query select 'unknown'::text, null::uuid[], 'none'::text,
      (select 'النص الحالي — قد لا يكون النص الذي كان نافذاً: ' || a.content_ar from public.articles a where a.id = p_article),
      'لا توجد نسخة تاريخية؛ النص الحالي للمقارنة فقط'::text;
    return;
  end if;
  select * into v from public.article_versions
   where article_id = p_article and publish_status in ('approved','published') and is_certain and certain_range @> d limit 1;
  if found then
    if v.end_status = 'open_ended_verified' and d > v.open_ended_verified_on then
      return query select 'uncertain'::text, array[v.id], 'research_only'::text, null::text,
        'لم يُتحقق من استمرار النفاذ بعد ' || v.open_ended_verified_on; return;
    end if;
    if v.action = 'repealed' then
      return query select 'repealed'::text, array[v.id], 'basis'::text, null::text,
        'ثبت الإلغاء في هذا التاريخ؛ النص السابق يبقى حاكماً للوقائع السابقة في حدود الأحكام الانتقالية'::text; return;
    end if;
    return query select 'certain'::text, array[v.id],
      case when v.text_verification_status in ('gazette_verified','official_consolidated') then 'basis' else 'research_only' end,
      null::text,
      case when v.text_verification_status in ('gazette_verified','official_consolidated') then 'نص موثق'
           else 'نص غير مصدق: متاح للبحث ولا يوصف بالحرفي ولا يُعتمد سنداً مؤكداً' end;
    return;
  end if;
  select array_agg(id) into cand from public.article_versions
   where article_id = p_article and publish_status in ('approved','published')
     and (effective_from_min is null or effective_from_min <= d)
     and (end_status <> 'ended' or effective_to_max is null or effective_to_max >= d)
     and not (is_certain and certain_range is not null and not certain_range @> d);
  if cand is not null and exists (select 1 from public.article_versions where id = any(cand) and effective_from_precision <> 'unknown') then
    return query select 'uncertain'::text, cand, 'research_only'::text, null::text, 'نسخ محتملة دون جزم'::text; return;
  end if;
  if cand is null and exists (select 1 from public.article_versions where article_id = p_article and effective_from_max < d)
                 and exists (select 1 from public.article_versions where article_id = p_article and effective_from_min > d) then
    return query select 'uncertain'::text, null::uuid[], 'research_only'::text, null::text, 'التاريخ في فجوة توثيق بين نسختين'::text; return;
  end if;
  return query select 'unknown'::text, cand, 'none'::text, null::text, 'بيانات غير كافية لتحديد النسخة'::text;
end $$;
grant execute on function public._t_law_as_of(uuid,date) to anon, authenticated;

-- ===================== fixtures (synthetic; dates are NOT verified legal dates) =====================
insert into public.eq_editors values ('a0000000-0000-0000-0000-00000000000e');
insert into public.admin_users values ('a0000000-0000-0000-0000-00000000000a');
insert into public.legal_reviewers(user_id, display_name, can_approve, can_publish) values
 ('a0000000-0000-0000-0000-0000000000a1', 'مُعتمِد علمي اختباري', true, false),
 ('a0000000-0000-0000-0000-0000000000b1', 'ناشر اختباري', false, true);
insert into public.laws(id, title_ar, slug, year_issued, status) values
 ('10000000-0000-0000-0000-000000000001','قانون اختبار إجرائي','t-proc',1991,'active'),
 ('10000000-0000-0000-0000-000000000002','قانون اختبار مسودة','t-draft',2020,'draft'),
 ('10000000-0000-0000-0000-000000000003','قانون اختبار ملغى','t-repealed',1996,'repealed'),
 ('10000000-0000-0000-0000-000000000004','قانون اختبار تعارض تواريخ','t-conflict',1974,'active');
insert into public.articles(id, law_id, article_number, content_ar, norm_nature) values
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','1','النص الحالي أ1: سبع سنوات','criminal_procedural'),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','2','النص الحالي أ2','criminal_procedural'),
 ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','3','النص الحالي أ3','unclassified'),
 ('20000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001','4','النص الحالي أ4','criminal_procedural'),
 ('20000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000003','5','النص الحالي أ5','civil_substantive'),
 ('20000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000002','6','مادة في قانون مسودة','unclassified'),
 ('20000000-0000-0000-0000-000000000008','10000000-0000-0000-0000-000000000001','8','النص الحالي أ8','criminal_procedural'),
 ('20000000-0000-0000-0000-000000000009','10000000-0000-0000-0000-000000000001','9','النص الحالي أ9','criminal_procedural'),
 ('20000000-0000-0000-0000-000000000010','10000000-0000-0000-0000-000000000001','10','النص الحالي أ10 (بلا نسخ)','unclassified');
insert into public.article_versions(id, article_id, version_no, action, content_ar, text_verification_status) values
 ('30000000-0000-0000-0000-000000000011','20000000-0000-0000-0000-000000000001',1,'original','أ1 ن1: عشر سنوات','official_consolidated'),
 ('30000000-0000-0000-0000-000000000012','20000000-0000-0000-0000-000000000001',2,'amended','أ1 ن2: سبع سنوات','official_consolidated'),
 ('30000000-0000-0000-0000-000000000021','20000000-0000-0000-0000-000000000002',1,'original','أ2 ن1','historical_unofficial'),
 ('30000000-0000-0000-0000-000000000022','20000000-0000-0000-0000-000000000002',2,'amended','أ2 ن2','historical_unofficial'),
 ('30000000-0000-0000-0000-000000000041','20000000-0000-0000-0000-000000000004',1,'original','أ4 ن1 (نسخة وحيدة، نص غير مصدق)','historical_unofficial'),
 ('30000000-0000-0000-0000-000000000051','20000000-0000-0000-0000-000000000005',1,'original','أ5 ن1','official_consolidated'),
 ('30000000-0000-0000-0000-000000000052','20000000-0000-0000-0000-000000000005',2,'repealed',null,'official_consolidated'),
 ('30000000-0000-0000-0000-000000000061','20000000-0000-0000-0000-000000000006',1,'original','نسخة منشورة في قانون مسودة','unverified'),
 ('30000000-0000-0000-0000-000000000081','20000000-0000-0000-0000-000000000008',1,'original','أ8 ن1','official_consolidated'),
 ('30000000-0000-0000-0000-000000000082','20000000-0000-0000-0000-000000000008',2,'amended','أ8 ن2','official_consolidated'),
 ('30000000-0000-0000-0000-000000000091','20000000-0000-0000-0000-000000000009',1,'original','أ9 ن1 مراجعة مخفية','official_consolidated'),
 ('30000000-0000-0000-0000-000000000092','20000000-0000-0000-0000-000000000009',2,'amended','أ9 ن2 مسودة','unverified');
select public._t_certain('30000000-0000-0000-0000-000000000011','2000-01-01','2010-01-01',null);
select public._t_certain('30000000-0000-0000-0000-000000000012','2010-01-01',null,'2026-12-01');
select public._t_certain('30000000-0000-0000-0000-000000000041','2000-01-01',null,'2026-12-01');
select public._t_certain('30000000-0000-0000-0000-000000000051','1996-01-01','2013-01-01',null);
select public._t_certain('30000000-0000-0000-0000-000000000052','2013-01-01',null,'2026-12-01');
select public._t_certain('30000000-0000-0000-0000-000000000081','2000-01-01','2005-01-01',null);
select public._t_certain('30000000-0000-0000-0000-000000000082','2008-01-01',null,'2026-12-01');
update public.article_versions set effective_from_min='2000-01-01', effective_from_max='2000-12-31', effective_from_precision='year',
  end_status='ended', effective_to_min='2009-07-01', effective_to_max='2009-07-31', effective_to_precision='month'
 where id='30000000-0000-0000-0000-000000000021';
update public.article_versions set effective_from_min='2009-07-01', effective_from_max='2009-07-31', effective_from_precision='month'
 where id='30000000-0000-0000-0000-000000000022';
select public._t_approve_publish('article_versions', id) from public.article_versions
 where id in ('30000000-0000-0000-0000-000000000021','30000000-0000-0000-0000-000000000022','30000000-0000-0000-0000-000000000061');
-- 15ج: precise day dates, approved, but NOT temporally verified
insert into public.article_versions(id, article_id, version_no, action, content_ar, text_verification_status, effective_from_min, effective_from_max, effective_from_precision)
 values ('30000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-000000000010',1,'original','نص دقيق التاريخ غير متحقق زمنياً','official_consolidated','2001-01-01','2001-01-01','day');
select public._t_approve_publish('article_versions','30000000-0000-0000-0000-0000000000e1');
-- 91: approved then hidden (reviewed, never public)
update public.article_versions set publish_status='approved', reviewed_by='مراجع', reviewed_at=now() where id='30000000-0000-0000-0000-000000000091';
update public.article_versions set publish_status='hidden' where id='30000000-0000-0000-0000-000000000091';
insert into public.eq_papers(id) values ('40000000-0000-0000-0000-000000000001');
insert into public.eq_questions(id,paper_id) values ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001');
insert into public.eq_solutions(id,question_id,review_status,reviewed_at,application_ar)
 values ('80000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','published',now(),'حل اختباري');
select 'fixtures' as step, count(*) versions, count(*) filter (where is_certain) certain,
       count(*) filter (where publish_status='published') published from public.article_versions;
