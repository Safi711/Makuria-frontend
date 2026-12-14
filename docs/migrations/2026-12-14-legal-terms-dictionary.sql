-- قاموس مكوريا للمصطلحات القانونية (Safi, 14 Dec 2026).
-- One row = one legal concept. forms = the term's own forms; synonyms = other
-- words/phrases with the same legal meaning. Read by Abu Rannat (principle
-- matching). Editable by editors in /admin/terms.
create table if not exists public.legal_terms (
  id uuid primary key default gen_random_uuid(),
  term_ar text not null unique check (length(btrim(term_ar)) between 2 and 80),
  forms text[] not null default '{}',
  synonyms text[] not null default '{}',
  note_ar text,
  status text not null default 'active' check (status in ('active','draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.legal_terms enable row level security;
drop policy if exists public_read_active_legal_terms on public.legal_terms;
create policy public_read_active_legal_terms on public.legal_terms
  for select using (status = 'active' or is_eq_editor() or is_admin_aal2());
drop policy if exists editors_write_legal_terms on public.legal_terms;
create policy editors_write_legal_terms on public.legal_terms
  for all using (is_eq_editor() or is_admin_aal2()) with check (is_eq_editor() or is_admin_aal2());
grant select on public.legal_terms to anon, authenticated;
grant insert, update, delete on public.legal_terms to authenticated;

insert into public.legal_terms (term_ar, forms, synonyms) values
  ($t$العقار$t$, array[$t$العقارات$t$,$t$عقار$t$,$t$عقارات$t$,$t$عقاري$t$,$t$العقاري$t$,$t$عقارية$t$,$t$العقارية$t$]::text[], array[]::text[]),
  ($t$الرهن$t$, array[$t$رهن$t$,$t$المرهون$t$,$t$المرهونة$t$,$t$مرهون$t$,$t$مرهونة$t$,$t$الراهن$t$,$t$المرتهن$t$,$t$الرهون$t$]::text[], array[$t$الرهن العقاري$t$,$t$الرهن التأميني$t$]::text[]),
  ($t$الهبة$t$, array[$t$هبة$t$,$t$الهبات$t$,$t$الواهب$t$,$t$الموهوب$t$,$t$الموهوب له$t$]::text[], array[]::text[]),
  ($t$الإيجار$t$, array[$t$إيجار$t$,$t$الإجارة$t$,$t$إجارة$t$,$t$الأجرة$t$,$t$أجرة$t$]::text[], array[$t$المؤجر$t$,$t$المستأجر$t$,$t$عقد الإيجار$t$]::text[]),
  ($t$التقادم$t$, array[$t$تقادم$t$,$t$بالتقادم$t$]::text[], array[$t$تقادم الدعوى$t$,$t$التقادم المسقط$t$,$t$التقادم المكسب$t$]::text[]),
  ($t$الحصانة$t$, array[$t$حصانة$t$,$t$الحصانات$t$,$t$حصانات$t$]::text[], array[$t$الحصانة القضائية$t$]::text[]),
  ($t$الاختصاص$t$, array[$t$اختصاص$t$,$t$الاختصاصات$t$,$t$باختصاص$t$]::text[], array[$t$اختصاص المحكمة$t$,$t$عدم الاختصاص$t$]::text[]),
  ($t$الرجعية$t$, array[$t$رجعية$t$,$t$رجعي$t$,$t$الرجعي$t$]::text[], array[$t$الأثر الرجعي$t$,$t$بأثر رجعي$t$,$t$عدم رجعية القانون$t$]::text[]),
  ($t$البيع$t$, array[$t$بيع$t$,$t$بيعها$t$,$t$وبيعها$t$,$t$المبيع$t$,$t$البائع$t$,$t$بيوع$t$]::text[], array[]::text[]),
  ($t$الفسخ$t$, array[$t$فسخ$t$,$t$الانفساخ$t$,$t$انفساخ$t$]::text[], array[]::text[]),
  ($t$التعويض$t$, array[$t$تعويض$t$,$t$التعويضات$t$,$t$تعويضات$t$]::text[], array[]::text[]),
  ($t$الشفعة$t$, array[$t$شفعة$t$,$t$الشفيع$t$]::text[], array[]::text[]),
  ($t$الوكالة$t$, array[$t$وكالة$t$,$t$الوكيل$t$,$t$الموكل$t$]::text[], array[]::text[]),
  ($t$الحيازة$t$, array[$t$حيازة$t$,$t$الحائز$t$]::text[], array[]::text[]),
  ($t$الدية$t$, array[$t$دية$t$,$t$الديات$t$]::text[], array[]::text[]),
  ($t$القتل$t$, array[$t$قتل$t$]::text[], array[]::text[]),
  ($t$الضرر$t$, array[$t$ضرر$t$,$t$الأضرار$t$,$t$أضرار$t$,$t$الضار$t$,$t$الإضرار$t$]::text[], array[]::text[]),
  ($t$المسؤولية$t$, array[$t$مسؤولية$t$,$t$المسئولية$t$,$t$مسئولية$t$,$t$المسؤول$t$,$t$المسئول$t$]::text[], array[]::text[]),
  ($t$الرقابة$t$, array[$t$رقابة$t$,$t$الرقيب$t$,$t$متولي الرقابة$t$]::text[], array[]::text[])
on conflict (term_ar) do nothing;
