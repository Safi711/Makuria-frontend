-- Classify the two published laws that had no category (safi, 2026-12-13,
-- approved in the PR 150 thread after a review of each law's subject).
--
-- * general-education-planning-2001 → social. Its articles set up the national
--   and state education authorities, curricula and teacher training; the
--   «social» category is described as «قوانين الرعاية الاجتماعية والصحة والتعليم».
-- * mineral-development-mining-2007 → economic. It is the repealed predecessor
--   of the 2015 mining law, which is already in «economic»
--   («القوانين الاقتصادية والتخطيط والتنمية»).
--
-- Data only: no schema change, no category created or renamed.
-- Applied to production 2026-12-13. Both rows had category_id NULL before.

update laws set category_id = (select id from categories where slug = 'social')
 where slug = 'general-education-planning-2001' and category_id is null;

update laws set category_id = (select id from categories where slug = 'economic')
 where slug = 'mineral-development-mining-2007' and category_id is null;

-- ── ROLLBACK (puts both rows back exactly as they were) ──────────────────────
-- update laws set category_id = null
--  where slug in ('general-education-planning-2001', 'mineral-development-mining-2007');
