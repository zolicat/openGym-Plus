import { describe, expect, it } from 'vitest'
import { EXIDX, everydayScore } from '../lib/exercises.ts'
import { MUSCLES, isMobility, muscleExercises, muscleRehab } from './MuscleData.js'
import { allMoves, defaultStep, matchesMove, REHAB_REGIONS, validStep } from './RehabData.js'
import library from './RehabLibrary.json'

const ids = Object.keys(MUSCLES)
const exerciseIds = id => muscleExercises(id).map(ex => ex.id)

describe('anatomy muscle links', () => {
  it('supplies names, parent areas and views for all 21 selections', () => {
    expect(ids).toHaveLength(21)
    expect(new Set(Object.values(MUSCLES).map(m => m.name)).size).toBe(ids.length)
    for (const muscle of Object.values(MUSCLES)) {
      expect(muscle.name).toMatch(/[\u4e00-\u9fff]/)
      expect(Object.hasOwn(REHAB_REGIONS, muscle.region)).toBe(true)
      expect(['front', 'back', 'side']).toContain(muscle.view)
    }
  })

  it.each(ids)('%s has distinct catalog entries in both demo lists and valid rehab links', id => {
    const rows = muscleExercises(id)
    expect(rows.some(isMobility)).toBe(true)
    expect(rows.some(ex => !isMobility(ex))).toBe(true)
    expect(rows.every(ex => ex === EXIDX[ex.id] && ex.img && ex.gif)).toBe(true)
    expect(new Set(exerciseIds(id)).size).toBe(rows.length)
    expect(rows.every((ex, i) => !i || everydayScore(rows[i - 1]) >= everydayScore(ex))).toBe(true)
    const moves = muscleRehab(id)
    expect(moves.length).toBeGreaterThan(0)
    expect(moves.map(m => m.id)).toEqual(MUSCLES[id].rehab)
    expect(new Set(moves).size).toBe(moves.length)
  })

  it('uses the curated primary targets, not just the old tag or a secondary muscle', () => {
    // Cable high row is tagged as lats in the raw list but corrected to upper back.
    expect(exerciseIds('upperBack')).toContain('0167')
    expect(exerciseIds('lats')).not.toContain('0167')
    expect(exerciseIds('pecs')).toContain('0025')
    expect(exerciseIds('triceps')).not.toContain('0025')
  })

  it('keeps the three deltoid heads and the two glute selections separate', () => {
    for (const [head, tag] of [['deltsFront', 'front delts'], ['deltsSide', 'side delts'], ['deltsRear', 'rear delts']]) {
      expect(muscleExercises(head).every(ex => ex.primaries?.includes(MUSCLES[head].slug) || ex.tg === tag)).toBe(true)
    }
    expect(exerciseIds('gluteMed')).toContain('0597')
    expect(exerciseIds('glutes')).not.toContain('0597')
    expect(muscleExercises('gluteMed').some(ex => /tensor fasciae latae/.test(ex.n))).toBe(false)
    expect(muscleExercises('traps').some(ex => ex.tg === 'levator scapulae')).toBe(false)
  })

  it('keeps targeted rehab separate from generic regional or user entries', () => {
    const data = { moves: { own: { id: 'own', region: 'thigh', name: '股四头肌' } } }
    const quads = muscleRehab('quads', data).map(m => m.id)
    expect(quads).toContain('ex-quad-set')
    expect(quads).toContain('ex-terminal-knee-ext')
    expect(quads).not.toContain('own')
    expect(quads).not.toContain('ex-hamstring-curls')
    expect(muscleRehab('hamstrings', data).map(m => m.id)).toContain('ex-hamstring-curls')
    expect(muscleRehab('triceps', data).map(m => m.id)).not.toContain('ex-elbow-extension-passive')
  })

  it('keeps the new targeted movements searchable and usable in a plan with sources', () => {
    const targets = {
      deltsFront: ['ex-shoulder-flexion-wall'],
      deltsSide: ['ex-shoulder-abduction-wall'],
      deltsRear: ['ex-shoulder-extension-wall', 'ex-posterior-shoulder-stretch'],
      pecs: ['ex-doorway-pec-stretch'],
      triceps: ['ex-isometric-elbow-extension'],
      obliques: ['ex-modified-side-plank', 'ex-seated-trunk-turn'],
      serratus: ['ex-supine-serratus-reach'],
      lats: ['ex-table-lat-stretch'],
      spinal: ['ex-bird-dog'],
    }
    const catalog = new Map(allMoves({}).map(move => [move.id, move]))
    for (const [id, expected] of Object.entries(targets)) {
      const { name, region } = MUSCLES[id]
      expect(muscleRehab(id).map(m => m.id)).toEqual(expect.arrayContaining(expected))
      for (const moveId of expected) {
        const move = catalog.get(moveId)
        expect(matchesMove(move, region, '', name)).toBe(true)
        expect(validStep(defaultStep(moveId), catalog)).toBe(true)
        expect(move.instructions.trim()).not.toBe('')
        const source = library.references[move.sourceId]
        expect(source.name.trim()).not.toBe('')
        expect(new URL(source.url).protocol).toBe('https:')
      }
    }
  })

  it('only treats exercises tagged rehab, stretching or mobility as movement demos', () => {
    for (const cat of ['rehab', 'stretching', 'mobility']) expect(isMobility({ cat })).toBe(true)
    for (const cat of ['strength', 'plyometrics', 'yoga', undefined]) expect(isMobility({ cat })).toBe(false)
  })

  it('does not treat a stale muscle or region ID as an unfiltered request', () => {
    for (const id of ['shoulder', 'unknown', 'toString', '__proto__', undefined]) {
      expect(muscleExercises(id)).toEqual([])
      expect(muscleRehab(id)).toEqual([])
    }
  })
})
