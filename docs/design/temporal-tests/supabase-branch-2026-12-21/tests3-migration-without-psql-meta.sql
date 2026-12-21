-- ===================== migration + guarded rollback (10, 19, 19ب) =====================
insert into public.eq_questions(id,paper_id) values
 ('50000000-0000-0000-0000-000000000035','40000000-0000-0000-0000-000000000001'),
 ('50000000-0000-0000-0000-000000000061','40000000-0000-0000-0000-000000000001'),
 ('50000000-0000-0000-0000-000000000066','40000000-0000-0000-0000-000000000001');
insert into public.eq_solutions(id,question_id,review_status,reviewed_at,application_ar) values
 ('682ad532-aebc-4920-8808-a523fc958275','50000000-0000-0000-0000-000000000035','published',now(), E'نص التطبيق الاختباري للسؤال 35\n\n────────\nالتطور القضائي اللاحق لتاريخ الامتحان: هامش اختباري 35'),
 ('c0b195fd-4aba-4fdd-a715-4ddaed9da888','50000000-0000-0000-0000-000000000061','published',now(), E'نص التطبيق الاختباري للسؤال 61\n\n────────\nالتطور القضائي اللاحق لتاريخ الامتحان: هامش اختباري 61'),
 ('4a5d4ba3-9b56-4717-8a03-8e1b56106a02','50000000-0000-0000-0000-000000000066','published',now(), E'نص التطبيق الاختباري للسؤال 66\n\n────────\nالتطور القضائي اللاحق لتاريخ الامتحان: هامش اختباري 66');
create table public._t_snap as select id, md5(application_ar) md5_orig, updated_at updated_orig from public.eq_solutions
 where id in ('682ad532-aebc-4920-8808-a523fc958275','c0b195fd-4aba-4fdd-a715-4ddaed9da888','4a5d4ba3-9b56-4717-8a03-8e1b56106a02');
create or replace function public._t_migrate(expected jsonb) returns int language plpgsql as $$
declare r record; sep constant text := E'\n\n────────\n'; a text; b text; n int := 0;
begin
  for r in select id, application_ar, subsequent_developments_ar from public.eq_solutions
            where id::text in (select jsonb_object_keys(expected)) for update loop
    if md5(r.application_ar) <> expected->>(r.id::text) then raise exception '% md5 mismatch', r.id; end if;
    if (length(r.application_ar) - length(replace(r.application_ar, sep, ''))) / length(sep) <> 1
      then raise exception '% must contain exactly one separator', r.id; end if;
    if r.subsequent_developments_ar is not null then raise exception '% target not empty', r.id; end if;
    a := split_part(r.application_ar, sep, 1); b := split_part(r.application_ar, sep, 2);
    if a || sep || b <> r.application_ar then raise exception '% split is lossy', r.id; end if;
    update public.eq_solutions set application_ar = a, subsequent_developments_ar = b, updated_at = now() where id = r.id;
    insert into _archive.footnote_migration_log
      (solution_id, md5_before, md5_after_application, md5_after_subsequent, updated_at_after, migrated_at)
    select id, md5(r.application_ar), md5(application_ar), md5(subsequent_developments_ar), updated_at, now()
      from public.eq_solutions where id = r.id;
    n := n + 1;
  end loop;
  if n <> 3 then raise exception 'aborted: % of 3 named rows found', n; end if;
  return n;
end $$;
create or replace function public._t_rollback() returns int language plpgsql as $$
declare n int; sep constant text := E'\n\n────────\n';
begin
  update public.eq_solutions s
     set application_ar = s.application_ar || sep || s.subsequent_developments_ar,
         subsequent_developments_ar = null, updated_at = now()
    from _archive.footnote_migration_log m
   where m.solution_id = s.id
     and s.id in ('682ad532-aebc-4920-8808-a523fc958275','c0b195fd-4aba-4fdd-a715-4ddaed9da888','4a5d4ba3-9b56-4717-8a03-8e1b56106a02')
     and m.batch_id = 'footnotes-2026-12' and m.rolled_back_at is null
     and md5(s.application_ar) = m.md5_after_application
     and md5(s.subsequent_developments_ar) = m.md5_after_subsequent
     and s.updated_at = m.updated_at_after
     and md5(s.application_ar || sep || s.subsequent_developments_ar) = m.md5_before;
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'rollback aborted: % of 3 rows unchanged since migration', n; end if;
  update _archive.footnote_migration_log set rolled_back_at = now() where batch_id = 'footnotes-2026-12' and rolled_back_at is null;
  return n;
end $$;
select test, r from (values
 ('10 stale fingerprint aborts', public._t('10','rejected', format($f$select public._t_migrate(%L::jsonb || '{"4a5d4ba3-9b56-4717-8a03-8e1b56106a02":"367b43bf5f0451035d6c09fa3836b231"}')$f$, (select jsonb_object_agg(id, md5_orig)::text from public._t_snap)))),
 ('10 two separators abort', public._t('10','rejected', format($f$update public.eq_solutions set application_ar = application_ar || E'\n\n────────\nفاصل ثان' where id='c0b195fd-4aba-4fdd-a715-4ddaed9da888'; select public._t_migrate(%L::jsonb || jsonb_build_object('c0b195fd-4aba-4fdd-a715-4ddaed9da888',(select md5(application_ar) from public.eq_solutions where id='c0b195fd-4aba-4fdd-a715-4ddaed9da888')))$f$, (select jsonb_object_agg(id, md5_orig)::text from public._t_snap)))),
 ('10 two of three ids abort', public._t('10','rejected', format($f$select public._t_migrate(%L::jsonb - '4a5d4ba3-9b56-4717-8a03-8e1b56106a02')$f$, (select jsonb_object_agg(id, md5_orig)::text from public._t_snap))))
) t(test, r);
select 'after aborted attempts' step, count(*) filter (where subsequent_developments_ar is not null) migrated,
  (select count(*) from _archive.footnote_migration_log) log_rows, bool_and(md5(application_ar) = s.md5_orig) unchanged
 from public.eq_solutions e join public._t_snap s using (id);
select public._t('10','accepted', format('select public._t_migrate(%L)', (select jsonb_object_agg(id, md5_orig)::text from public._t_snap))) as migrate;
select e.id, md5(e.application_ar || E'\n\n────────\n' || e.subsequent_developments_ar) = s.md5_orig lossless,
       m.md5_before = s.md5_orig log_ok, m.updated_at_after = e.updated_at log_updated_ok
 from public.eq_solutions e join public._t_snap s using (id) join _archive.footnote_migration_log m on m.solution_id = e.id;
select pg_sleep(0.05);
select test, r from (values
 ('19 text edited', public._t('19','rejected',$q$update public.eq_solutions set application_ar = application_ar || ' (تعديل)' where id='c0b195fd-4aba-4fdd-a715-4ddaed9da888'; select public._t_rollback()$q$)),
 ('19 footnote edited', public._t('19','rejected',$q$update public.eq_solutions set subsequent_developments_ar = subsequent_developments_ar || ' (تعديل)' where id='4a5d4ba3-9b56-4717-8a03-8e1b56106a02'; select public._t_rollback()$q$)),
 ('19 edited then restored', public._t('19','rejected',$q$update public.eq_solutions set application_ar = application_ar || 'x' where id='682ad532-aebc-4920-8808-a523fc958275'; update public.eq_solutions set application_ar = left(application_ar, length(application_ar)-1) where id='682ad532-aebc-4920-8808-a523fc958275'; select public._t_rollback()$q$)),
 ('19 other column touched', public._t('19','rejected',$q$update public.eq_solutions set review_status = review_status where id='682ad532-aebc-4920-8808-a523fc958275'; select public._t_rollback()$q$)),
 ('19ب text update', public._t('19ب','rejected',$q$do $d$ declare u0 timestamptz; u1 timestamptz; begin select updated_at into u0 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; perform pg_sleep(0.01); update public.eq_solutions set application_ar='تغيير' where id='80000000-0000-0000-0000-000000000001'; select updated_at into u1 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; raise exception '%', case when u1 > u0 then 'PASS moved' else 'FAIL not moved' end; end $d$$q$)),
 ('19ب explicit old updated_at overridden', public._t('19ب','rejected',$q$do $d$ declare u0 timestamptz; u1 timestamptz; begin select updated_at into u0 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; update public.eq_solutions set conclusion_ar='x', updated_at=u0 where id='80000000-0000-0000-0000-000000000001'; select updated_at into u1 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; raise exception '%', case when u1 > u0 then 'PASS moved' else 'FAIL not moved' end; end $d$$q$)),
 ('19ب temporal fields', public._t('19ب','rejected',$q$do $d$ declare u0 timestamptz; u1 timestamptz; begin select updated_at into u0 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; update public.eq_solutions set verification_notes_ar='ملاحظة', law_as_of_min='2009-07-01', law_as_of_max='2009-07-31', law_as_of_precision='month' where id='80000000-0000-0000-0000-000000000001'; select updated_at into u1 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; raise exception '%', case when u1 > u0 then 'PASS moved' else 'FAIL not moved' end; end $d$$q$)),
 ('19ب editor via RLS', public._t('19ب','rejected',$q$do $d$ declare u0 timestamptz; u1 timestamptz; begin select updated_at into u0 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; perform set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-0000-0000-00000000000e"}',true); set local role authenticated; update public.eq_solutions set issue_ar='محرر' where id='80000000-0000-0000-0000-000000000001'; reset role; select updated_at into u1 from public.eq_solutions where id='80000000-0000-0000-0000-000000000001'; raise exception '%', case when u1 > u0 then 'PASS moved' else 'FAIL not moved' end; end $d$$q$))
) t(test, r);
select public._t('10','accepted','select public._t_rollback()') as rollback, public._t('10','rejected','select public._t_rollback()') as second_rollback,
       public._t('10','accepted', format('select public._t_migrate(%L)', (select jsonb_object_agg(id, md5_orig)::text from public._t_snap))) as remigrate_after_rollback,
       public._t('10','rejected',$q$insert into _archive.footnote_migration_log(solution_id, md5_before) values ('682ad532-aebc-4920-8808-a523fc958275','x')$q$) as second_open_attempt,
       public._t('10','accepted','select public._t_rollback()') as rollback_again;
select 'final' step, bool_and(md5(e.application_ar)=s.md5_orig and e.subsequent_developments_ar is null) restored_exact,
       (select count(*) from _archive.footnote_migration_log) log_rows, (select count(*) from _archive.footnote_migration_log where rolled_back_at is null) open_rows
  from public.eq_solutions e join public._t_snap s using (id);

-- ===================== data-level checks 4, 8, 9, 11 =====================
insert into public.legal_principles(id,title_ar,slug,category,review_status,rule_origin_min,rule_origin_max,rule_origin_precision,rule_origin_basis,rule_origin_ref)
 values ('90000000-0000-0000-0000-000000000001','مبدأ اختباري','t-principle','إجراءات','published','1991-01-01','1991-12-31','year','statute','قانون اختباري م1');
insert into public.legal_principle_events(id,principle_id,event_year,event_type,review_status,judgment_date_min,judgment_date_max,judgment_date_precision,interpretive_of_earlier_rule)
 values ('91000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001',2012,'reaffirmed','published','2012-05-10','2012-05-10','day',true);
select 'test 4' t, case when e.judgment_date_min > '2009-02-28' then 'تفسير قضائي لاحق' else 'سابقة متاحة' end classification,
       p.rule_origin_max < e.judgment_date_min rule_older, e.publication_precision
  from public.legal_principles p join public.legal_principle_events e on e.principle_id = p.id;
select 'test 8' t, a.article_number, count(v.*) approved_versions, count(v.*) > 1 or not bool_or(v.is_certain and v.end_status = 'open_ended_verified') ask_for_date
  from public.articles a join public.article_versions v on v.article_id = a.id and v.publish_status in ('approved','published')
 where a.id in ('20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000004') group by a.article_number order by 2;
select 'test 9' t, l.effective_from_precision, l.temporal_verification_status,
       (select string_agg(c.value_min || ' ' || c.source_type, ' ; ' order by c.value_min) from public.legal_date_claims c where c.law_id = l.id and c.date_kind = 'effective_from') claims
  from public.laws l where l.id = '10000000-0000-0000-0000-000000000004';
select 'summary' s, count(*) total,
  count(*) filter (where expected = actual or (actual = 'rejected' and evidence like 'PASS%')) matched,
  count(*) filter (where not (expected = actual or (actual = 'rejected' and evidence like 'PASS%'))) mismatched
 from public._t_results;
select seq, test, expected, actual, left(evidence, 120) from public._t_results
 where not (expected = actual or (actual = 'rejected' and evidence like 'PASS%')) order by seq;
