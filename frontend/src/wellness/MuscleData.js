import { CATALOGUE, everydayScore } from '../lib/exercises.ts'
import { canonicalMuscle } from '../lib/muscles.ts'
import { allMoves } from './RehabData.js'
import { MUSCLES } from './MuscleGroups.js'

export { MUSCLES }

export function isMobility(ex) {
  return ex.cat === 'rehab' || ex.cat === 'stretching' || ex.cat === 'mobility'
}

function primaryTargets(ex) {
  // The general workload map merges abductors into glutes, and levator scapulae into
  // traps. Keep the anatomy selector narrower, even when the catalog's overlay merges them.
  if (ex.tg === 'abductors') return /medius|abduction|clam|side lying leg raise/.test(ex.n) ? ['glute-med'] : []
  if (ex.tg === 'glutes' && /medius/.test(ex.n)) return ['glute-med']
  if (ex.tg === 'glutes' && /piriformis/.test(ex.n)) return []
  if (ex.tg === 'levator scapulae') return []
  return ex.primaries?.length ? ex.primaries : [canonicalMuscle(ex.tg)]
}

// Build the primary-muscle index once. Only sort groups that the user opens.
let bySlug
const sorted = new Map()
export function muscleExercises(id) {
  if (!Object.hasOwn(MUSCLES, id)) return []
  const { slug } = MUSCLES[id]
  if (!bySlug) {
    bySlug = new Map()
    for (const exercise of CATALOGUE) {
      for (const key of primaryTargets(exercise)) {
        if (!bySlug.has(key)) bySlug.set(key, [])
        const group = bySlug.get(key)
        if (group.at(-1) !== exercise) group.push(exercise)
      }
    }
  }
  if (!sorted.has(slug)) {
    const matches = bySlug.get(slug) ?? []
    matches.sort((a, b) => everydayScore(b) - everydayScore(a) || a.n.length - b.n.length)
    sorted.set(slug, matches)
  }
  return sorted.get(slug)
}

export function muscleRehab(id, data = {}) {
  if (!Object.hasOwn(MUSCLES, id)) return []
  const ids = MUSCLES[id].rehab
  if (!ids) return []
  const moves = new Map(allMoves(data).map(move => [move.id, move]))
  return ids.map(key => moves.get(key)).filter(Boolean)
}
