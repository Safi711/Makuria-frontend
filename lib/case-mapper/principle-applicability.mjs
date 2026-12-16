// «ينطبق إذا ثبت…» — how Abu Rannat shows a principle's applicability
// (safi, 16 Dec 2026). TEST ENVIRONMENT ONLY: off in production.
//
// Input: the v3 judge's grade per principle (direct / supporting /
// conditional / none) and the visitor's facts. Rules:
//   - «none» is never shown.
//   - direct/supporting whose required fact («الوقائع اللازمة») is absent from
//     the facts becomes conditional — never hidden.
//   - a conditional principle is shown AFTER the applicable ones, with the
//     fact it depends on and a clear question about it, and it is never the
//     governing principle.
import { conditionFor, missingRequiredFact } from './principle-conditions.mjs'

/** Off on the live site whatever else is set; on in preview and local dev
 * unless ABU_RANNAT_APPLICABILITY=0. */
export function applicabilityDisplayEnabled(env = process.env) {
  if (env.VERCEL_ENV === 'production') return false
  return env.ABU_RANNAT_APPLICABILITY !== '0'
}

/**
 * @param {Map<string, 'direct'|'supporting'|'conditional'|'none'>} grades  principle id → v3 grade
 * @param {Array<{id: string, slug: string|null}>} principles  the judged shortlist
 * @param {string} facts  the visitor's facts as typed
 * @returns {{ verdicts: Map<string, 'yes'|'no'>, applicability: Map<string, {grade: 'direct'|'supporting'|'conditional', condition?: string, ask?: string}> }}
 */
export function applyApplicability(grades, principles, facts) {
  const verdicts = new Map()
  const applicability = new Map()
  for (const p of principles) {
    let grade = grades.get(p.id)
    if (!grade) continue
    if (grade === 'none') { verdicts.set(p.id, 'no'); continue }
    const slug = p.slug ?? ''
    const card = conditionFor(slug)
    const missing = grade === 'conditional' ? null : missingRequiredFact(slug, facts)
    if (missing) grade = 'conditional'
    verdicts.set(p.id, 'yes')
    if (grade === 'conditional') {
      applicability.set(p.id, {
        grade,
        condition: missing ?? card?.issue ?? undefined,
        ask: card?.ask ?? undefined,
      })
    } else {
      applicability.set(p.id, { grade })
    }
  }
  return { verdicts, applicability }
}

/** Applicable principles first, conditional ones after; order kept otherwise. */
export function orderByApplicability(list, applicabilityOf) {
  const isCond = (x) => applicabilityOf(x)?.grade === 'conditional'
  return [...list.filter((x) => !isCond(x)), ...list.filter(isCond)]
}
