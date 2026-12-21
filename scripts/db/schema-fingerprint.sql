-- Read-only schema fingerprint for public + _archive (+ storage policies/buckets, cron jobs).
-- Same query on production and on a rebuilt database; rows must match.
with
nsp as (select oid, nspname from pg_namespace where nspname in ('public','_archive')),
rels as (
  select c.*, format('%I.%I', n.nspname, c.relname) fq from pg_class c join nsp n on n.oid=c.relnamespace
  where c.relkind in ('r','v','S','p') and not exists (select 1 from pg_depend d where d.objid=c.oid and d.deptype='e')),
fns as (
  select p.*, format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) sig
  from pg_proc p join nsp n on n.oid=p.pronamespace
  where not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')),
fp as (
  select 'table' k, r.fq n, md5(coalesce((select string_agg(concat_ws('|', a.attname, format_type(a.atttypid,a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated,
        pg_get_expr(ad.adbin, ad.adrelid), a.attcollation::regcollation::text), ',' order by a.attnum)
      from pg_attribute a left join pg_attrdef ad on ad.adrelid=a.attrelid and ad.adnum=a.attnum
      where a.attrelid=r.oid and a.attnum>0 and not a.attisdropped),'') || '|' || r.relkind::text || '|' || coalesce(array_to_string(r.reloptions,','),'')
      || '|rls=' || r.relrowsecurity || r.relforcerowsecurity) h
  from rels r where r.relkind in ('r','p','S')
  union all select 'view', r.fq, md5(pg_get_viewdef(r.oid) || coalesce(array_to_string(r.reloptions,','),'')) from rels r where r.relkind='v'
  union all select 'constraint', r.fq||'.'||c.conname, md5(pg_get_constraintdef(c.oid)) from rels r join pg_constraint c on c.conrelid=r.oid where c.contype in ('p','u','c','x','f')
  union all select 'index', r.fq||'.'||ic.relname, md5(pg_get_indexdef(i.indexrelid)) from pg_index i join rels r on r.oid=i.indrelid join pg_class ic on ic.oid=i.indexrelid
  union all select 'function', f.sig, md5(concat_ws('|', f.prosrc, f.prorettype::regtype::text, f.prolang::text, f.prosecdef, f.provolatile::text, f.proretset,
      array_to_string(f.proconfig,','), (select l.lanname from pg_language l where l.oid=f.prolang))) from fns f
  union all select 'trigger', r.fq||'.'||t.tgname, md5(pg_get_triggerdef(t.oid) || t.tgenabled::text) from rels r join pg_trigger t on t.tgrelid=r.oid and not t.tgisinternal
  union all select 'policy', p.schemaname||'.'||p.tablename||'.'||p.policyname, md5(concat_ws('|', p.permissive, p.cmd, array_to_string(p.roles,','), p.qual, p.with_check))
    from pg_policies p where p.schemaname in ('public','_archive','storage')
  union all select 'acl', r.fq, md5(coalesce((select string_agg(x, ',' order by x) from (select case when e.grantee=0 then 'public' else e.grantee::regrole::text end||'='||e.privilege_type||case when e.is_grantable then '*' else '' end x
      from aclexplode(r.relacl) e where e.grantee<>r.relowner) s),'')) from rels r
  union all select 'colacl', r.fq||'.'||a.attname, md5(coalesce((select string_agg(x, ',' order by x) from (select case when e.grantee=0 then 'public' else e.grantee::regrole::text end||'='||e.privilege_type x
      from aclexplode(a.attacl) e) s),'')) from rels r join pg_attribute a on a.attrelid=r.oid and a.attnum>0 and not a.attisdropped and a.attacl is not null
  union all select 'funcacl', f.sig, md5(coalesce((select string_agg(x, ',' order by x) from (select case when e.grantee=0 then 'public' else e.grantee::regrole::text end||'='||e.privilege_type x
      from aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) e where e.grantee<>f.proowner) s),'')) from fns f
  union all select 'schemaacl', n.nspname, md5(coalesce((select string_agg(x, ',' order by x) from (select case when e.grantee=0 then 'public' else e.grantee::regrole::text end||'='||e.privilege_type x
      from aclexplode(pn.nspacl) e where e.grantee<>pn.nspowner) s),'')) from nsp n join pg_namespace pn on pn.oid=n.oid
  union all select 'defacl', pg_get_userbyid(d.defaclrole)||'.'||d.defaclobjtype::text, md5(coalesce((select string_agg(x, ',' order by x) from (select case when e.grantee=0 then 'public' else e.grantee::regrole::text end||'='||e.privilege_type x
      from aclexplode(d.defaclacl) e where e.grantee<>d.defaclrole) s),'')) from pg_default_acl d where d.defaclnamespace='public'::regnamespace and pg_get_userbyid(d.defaclrole)='postgres'
  union all select 'bucket', b.id, md5(concat_ws('|', b.name, b.public, b.file_size_limit, b.allowed_mime_types::text)) from storage.buckets b
  union all select 'cron', j.jobname, md5(concat_ws('|', j.schedule, j.command)) from cron.job j
  union all select 'extension', e.extname, md5(n.nspname) from pg_extension e join pg_namespace n on n.oid=e.extnamespace
     where e.extname in ('uuid-ossp','pgcrypto','pg_trgm','unaccent','ltree','vector','pg_cron')
)
select json_agg(json_build_array(k, n, h) order by k, n) from fp;
