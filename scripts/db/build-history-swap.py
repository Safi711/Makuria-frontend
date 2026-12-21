#!/usr/bin/env python3
"""Build the production SQL that replaces the migration history with one baseline row.

Usage:
  build-history-swap.py <baseline.sql> <version> <expected_history_md5> <expected_rows> <out_dir>

Writes three files into out_dir (nothing is executed here):
  swap.sql      backup the current history to _archive, then replace it with one baseline row
  verify.sql    read-only checks after the swap
  rollback.sql  restore the exact previous history from the backup

Only supabase_migrations.schema_migrations is touched. No application table, row, policy,
grant or function changes. Each file runs in one transaction and stops on any mismatch.
"""
import hashlib
import os
import sys

baseline_path, version, expected_md5, expected_rows, out_dir = sys.argv[1:6]
baseline = open(baseline_path, encoding="utf-8").read()
tag = "$baseline_" + version + "$"
if tag in baseline:
    sys.exit("dollar-quote tag occurs inside the baseline")
baseline_md5 = hashlib.md5(baseline.encode("utf-8")).hexdigest()
backup = "_archive.schema_migrations_before_baseline_" + version[:8]

history_md5_expr = (
    "md5(string_agg(version||'|'||coalesce(name,'')||'|'||"
    "coalesce(array_to_string(statements,E'\\x1f'),''), E'\\x1e' order by version))"
)

swap = f"""-- Replace production migration history with one baseline row ({version}).
-- Baseline file md5: {baseline_md5}
-- Expected history before: {expected_rows} rows, md5 {expected_md5}
begin;

do $chk$
declare n int; h text;
begin
  select count(*), {history_md5_expr} into n, h from supabase_migrations.schema_migrations;
  if n <> {expected_rows} or h <> '{expected_md5}' then
    raise exception 'history changed since the plan was built: % rows, md5 %', n, h;
  end if;
  if to_regclass('{backup}') is not null then
    raise exception 'backup table {backup} already exists';
  end if;
end $chk$;

create table {backup} as select * from supabase_migrations.schema_migrations;
revoke all on table {backup} from public, anon, authenticated, service_role;
comment on table {backup} is 'Full migration history before the baseline swap of {version}. Rollback source. Do not modify.';

delete from supabase_migrations.schema_migrations;

insert into supabase_migrations.schema_migrations (version, name, statements)
values ('{version}', 'baseline_schema', array[{tag}{baseline}{tag}]);

do $chk2$
declare n int; m text; b int; bh text;
begin
  select count(*) into n from supabase_migrations.schema_migrations;
  select md5(statements[1]) into m from supabase_migrations.schema_migrations where version = '{version}';
  select count(*), {history_md5_expr} into b, bh from {backup};
  if n <> 1 or m <> '{baseline_md5}' or b <> {expected_rows} or bh <> '{expected_md5}' then
    raise exception 'post-swap check failed: rows %, baseline md5 %, backup rows %, backup md5 %', n, m, b, bh;
  end if;
end $chk2$;

commit;
"""

verify = f"""-- Read-only checks after the swap.
select
  (select count(*) from supabase_migrations.schema_migrations) as history_rows,          -- expect 1
  (select md5(statements[1]) from supabase_migrations.schema_migrations
     where version = '{version}') as baseline_md5,                                      -- expect {baseline_md5}
  (select count(*) from {backup}) as backup_rows,                                       -- expect {expected_rows}
  (select {history_md5_expr} from {backup}) as backup_md5;                              -- expect {expected_md5}
"""

rollback = f"""-- Restore the exact migration history from before the baseline swap.
begin;
do $chk$
declare b int; bh text;
begin
  select count(*), {history_md5_expr} into b, bh from {backup};
  if b <> {expected_rows} or bh <> '{expected_md5}' then
    raise exception 'backup does not match: % rows, md5 %', b, bh;
  end if;
end $chk$;

delete from supabase_migrations.schema_migrations;
insert into supabase_migrations.schema_migrations select * from {backup};

do $chk2$
declare n int; h text;
begin
  select count(*), {history_md5_expr} into n, h from supabase_migrations.schema_migrations;
  if n <> {expected_rows} or h <> '{expected_md5}' then
    raise exception 'restore check failed: % rows, md5 %', n, h;
  end if;
end $chk2$;
commit;
-- The backup table is kept; drop it only with separate approval.
"""

os.makedirs(out_dir, exist_ok=True)
for name, text in (("swap.sql", swap), ("verify.sql", verify), ("rollback.sql", rollback)):
    with open(os.path.join(out_dir, name), "w", encoding="utf-8") as f:
        f.write(text)
print("baseline md5", baseline_md5)
