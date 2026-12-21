-- safi 2026-12-20: record the legislative cut-off of the MoJ 9th revised edition for the
-- Criminal Procedure Act 1991 in separate metadata keys. Source coverage date ≠ in-force date;
-- the law's status is NOT changed. APPLIED 2026-12-20 (status stayed 'active').
update laws set metadata = metadata || jsonb_build_object(
  'source_edition', 'moj-9th-revised',
  'source_coverage_through', '2015-03-31',
  'source_coverage_note', 'مقدمة الطبعة التاسعة المراجعة (وزارة العدل): تغطي التشريعات حتى 31/3/2015. تاريخ تغطية المصدر لا تاريخ نفاذ القانون، ولا يغير حالة النفاذ (قرار صافي 20/12/2026).')
where id = 'e7e6d945-d0af-4dea-9160-93c01104b8f6'
  and md5(metadata::text) = '989dc935dd8a3a303f66f3da3ed5beeb'   -- metadata before the change
  and not metadata ? 'source_coverage_through';

-- Rollback (restores the exact previous metadata; checked: md5 of the result = 989dc935dd8a3a303f66f3da3ed5beeb)
-- update laws set metadata = metadata - 'source_edition' - 'source_coverage_through' - 'source_coverage_note'
-- where id = 'e7e6d945-d0af-4dea-9160-93c01104b8f6'
--   and md5((metadata - 'source_edition' - 'source_coverage_through' - 'source_coverage_note')::text) = '989dc935dd8a3a303f66f3da3ed5beeb';
